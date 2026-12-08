import crypto from 'node:crypto';
import { createWorkerApp } from '../src/index.js';
import { base64UrlEncode, resetCryptoCachesForTesting } from '../src/crypto.js';
import { resetFirebaseAdminCacheForTesting } from '../src/firebaseAdmin.js';

class BenchD1Database {
  constructor() {
    this.emailOtps = new Map();
    this.rateLimits = new Map();
  }
  prepare(sql) {
    const db = this;
    return {
      _params: [],
      bind(...params) {
        this._params = params;
        return this;
      },
      async first() {
        if (sql.includes('rate_limits')) return db.rateLimits.get(this._params[0]) || null;
        return db.emailOtps.get(this._params[0]) || null;
      },
      async run() {
        if (sql.includes('INSERT INTO rate_limits')) {
          db.rateLimits.set(this._params[0], { count: 1, window_reset_at: this._params[1] });
        } else if (sql.includes('UPDATE rate_limits')) {
          const row = db.rateLimits.get(this._params[0]);
          if (row) row.count += 1;
        } else if (sql.includes('INSERT INTO email_otps')) {
          const [email, uid, otp_hash, expires_at, resend_available_at, created_at, updated_at] = this._params;
          db.emailOtps.set(email, { email, uid, otp_hash, expires_at, resend_available_at, attempts: 0, created_at, updated_at });
        } else if (sql.includes('WHERE email =')) {
          db.emailOtps.delete(this._params[0]);
        }
        return { success: true };
      },
    };
  }
}

const enc = new TextEncoder();

async function benchmark() {
  resetCryptoCachesForTesting();
  resetFirebaseAdminCacheForTesting();

  const userKeys = await crypto.webcrypto.subtle.generateKey(
    { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
    true,
    ['sign', 'verify']
  );
  const saKeys = await crypto.webcrypto.subtle.generateKey(
    { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
    true,
    ['sign', 'verify']
  );

  const jwk = await crypto.webcrypto.subtle.exportKey('jwk', userKeys.publicKey);
  jwk.kid = 'bench-kid';
  jwk.alg = 'RS256';
  const pkcs8 = await crypto.webcrypto.subtle.exportKey('pkcs8', saKeys.privateKey);
  const b64 = Buffer.from(pkcs8).toString('base64').match(/.{1,64}/g).join('\n');
  const saPem = `-----BEGIN PRIVATE KEY-----\n${b64}\n-----END PRIVATE KEY-----`;

  let nowMs = 1_796_640_000_000;
  const projectId = 'jobportal-1c807';
  const uid = 'bench_uid';
  const email = 'bench@example.com';
  let capturedOtp = '000000';

  const headerB64 = base64UrlEncode(enc.encode(JSON.stringify({ alg: 'RS256', kid: 'bench-kid' })));
  const payloadB64 = base64UrlEncode(
    enc.encode(
      JSON.stringify({
        iss: `https://securetoken.google.com/${projectId}`,
        aud: projectId,
        auth_time: Math.floor(nowMs / 1000) - 5,
        sub: uid,
        iat: Math.floor(nowMs / 1000) - 5,
        exp: Math.floor(nowMs / 1000) + 3600,
        email,
        email_verified: false,
      })
    )
  );
  const sig = await crypto.webcrypto.subtle.sign('RSASSA-PKCS1-v1_5', userKeys.privateKey, enc.encode(`${headerB64}.${payloadB64}`));
  const idToken = `${headerB64}.${payloadB64}.${base64UrlEncode(sig)}`;

  const mockFetch = async (url, init = {}) => {
    const u = String(url);
    if (u.includes('jwk')) {
      return new Response(JSON.stringify({ keys: [jwk] }), {
        status: 200,
        headers: { 'Cache-Control': 'public, max-age=3600' },
      });
    }
    if (u.includes('oauth2.googleapis.com')) {
      return new Response(JSON.stringify({ access_token: 'bench_sa_token', expires_in: 3600 }), { status: 200 });
    }
    if (u.includes('accounts:lookup')) {
      return new Response(JSON.stringify({ users: [{ localId: uid, email, emailVerified: false, disabled: false }] }), { status: 200 });
    }
    if (u.includes('accounts:update')) {
      return new Response(JSON.stringify({ localId: uid, email, emailVerified: true }), { status: 200 });
    }
    if (u.includes('brevo.com')) {
      const b = JSON.parse(init.body);
      const m = /\b(\d{6})\b/.exec(b.textContent);
      if (m) capturedOtp = m[1];
      return new Response(JSON.stringify({ messageId: 'bench' }), { status: 201 });
    }
    throw new Error(`Unexpected URL ${u}`);
  };

  const db = new BenchD1Database();
  const env = {
    DB: db,
    FIREBASE_PROJECT_ID: projectId,
    FIREBASE_CLIENT_EMAIL: 'bench@jobportal-1c807.iam.gserviceaccount.com',
    FIREBASE_PRIVATE_KEY: saPem,
    OTP_HMAC_SECRET: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
    BREVO_API_KEY: 'bench-key',
    BREVO_SENDER_EMAIL: 'noreply@nexthire.local',
    ALLOWED_ORIGINS: 'http://localhost:5173',
  };
  const worker = createWorkerApp({ fetchFn: mockFetch, nowFn: () => nowMs });

  // Measure average cold-start request across 20 cache resets (avoids Windows 15.6ms process.cpuUsage tick quantization)
  const COLD_RUNS = 20;
  const coldCpuStart = process.cpuUsage();
  const coldWallStart = performance.now();
  for (let c = 0; c < COLD_RUNS; c += 1) {
    resetCryptoCachesForTesting();
    resetFirebaseAdminCacheForTesting();
    nowMs += 65_000;
    db.rateLimits.clear();
    await worker.fetch(
      new Request('http://localhost:8787/api/otp/send', {
        method: 'POST',
        headers: { Authorization: `Bearer ${idToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      }),
      env
    );
  }
  const coldWallMs = (performance.now() - coldWallStart) / COLD_RUNS;
  const coldCpuDiff = process.cpuUsage(coldCpuStart);
  const coldCpuMs = (coldCpuDiff.user + coldCpuDiff.system) / 1000 / COLD_RUNS;

  // Measure warm isolate steady-state across 100 send + verify cycles
  const ITERATIONS = 100;
  const warmCpuStart = process.cpuUsage();
  const warmWallStart = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    nowMs += 65_000;
    db.rateLimits.clear();
    await worker.fetch(
      new Request('http://localhost:8787/api/otp/send', {
        method: 'POST',
        headers: { Authorization: `Bearer ${idToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      }),
      env
    );
    await worker.fetch(
      new Request('http://localhost:8787/api/otp/verify', {
        method: 'POST',
        headers: { Authorization: `Bearer ${idToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ otp: capturedOtp }),
      }),
      env
    );
  }
  const warmWallMs = (performance.now() - warmWallStart) / (ITERATIONS * 2);
  const warmCpuDiff = process.cpuUsage(warmCpuStart);
  const warmAvgCpuMs = (warmCpuDiff.user + warmCpuDiff.system) / 1000 / (ITERATIONS * 2);

  console.log(`COLD_REQUEST_CPU_MS=${coldCpuMs.toFixed(3)} WALL_MS=${coldWallMs.toFixed(3)}`);
  console.log(`WARM_AVG_CPU_MS=${warmAvgCpuMs.toFixed(3)} WALL_MS=${warmWallMs.toFixed(3)}`);
}

benchmark().catch((err) => {
  console.error(err);
  process.exit(1);
});
