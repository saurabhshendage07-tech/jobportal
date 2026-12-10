import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createWorkerApp } from '../src/index.js';
import { base64UrlEncode, resetCryptoCachesForTesting } from '../src/crypto.js';
import { resetFirebaseAdminCacheForTesting } from '../src/firebaseAdmin.js';

// In-memory mock implementing Cloudflare D1 prepared-statement semantics for worker SQL queries
class MockD1Database {
  constructor() {
    this.emailOtps = new Map();
    this.mobileOtps = new Map();
    this.mobileAccounts = new Map();
    this.rateLimits = new Map();
  }

  _storeFor(q) {
    return q.includes('mobile_otps') ? this.mobileOtps : this.emailOtps;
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
        const q = sql.replace(/\s+/g, ' ').trim();
        if (q.startsWith('SELECT count, window_reset_at FROM rate_limits')) {
          return db.rateLimits.get(this._params[0]) || null;
        }
        if (q.startsWith('SELECT phone, uid, email, updated_at FROM mobile_accounts')) {
          return db.mobileAccounts.get(this._params[0]) || null;
        }
        if (q.startsWith('SELECT expires_at, resend_available_at FROM')) {
          const row = db._storeFor(q).get(this._params[0]);
          return row ? { expires_at: row.expires_at, resend_available_at: row.resend_available_at } : null;
        }
        if (/^SELECT (email|phone), uid, otp_hash, expires_at, attempts FROM /.test(q)) {
          return db._storeFor(q).get(this._params[0]) || null;
        }
        throw new Error(`Unsupported first() query in mock D1: ${q}`);
      },
      async run() {
        const q = sql.replace(/\s+/g, ' ').trim();
        if (q.startsWith('INSERT INTO rate_limits')) {
          const [bucketKey, windowResetAt] = this._params;
          db.rateLimits.set(bucketKey, { bucket_key: bucketKey, count: 1, window_reset_at: windowResetAt });
          return { success: true };
        }
        if (q.startsWith('UPDATE rate_limits SET count = count + 1')) {
          const [bucketKey] = this._params;
          const row = db.rateLimits.get(bucketKey);
          if (row) row.count += 1;
          return { success: true };
        }
        if (q.startsWith('INSERT INTO mobile_accounts')) {
          const [phone, uid, email, updatedAt] = this._params;
          db.mobileAccounts.set(phone, { phone, uid, email, updated_at: updatedAt });
          return { success: true };
        }
        if (q.startsWith('INSERT INTO email_otps') || q.startsWith('INSERT INTO mobile_otps')) {
          const [keyVal, uid, otpHash, expiresAt, resendAvailableAt, createdAt, updatedAt] = this._params;
          const isMobile = q.includes('mobile_otps');
          db._storeFor(q).set(keyVal, {
            ...(isMobile ? { phone: keyVal } : { email: keyVal }),
            uid,
            otp_hash: otpHash,
            expires_at: expiresAt,
            resend_available_at: resendAvailableAt,
            attempts: 0,
            created_at: createdAt,
            updated_at: updatedAt,
          });
          return { success: true };
        }
        if (q.includes('WHERE expires_at <=')) {
          const [nowMs] = this._params;
          const store = db._storeFor(q);
          for (const [k, v] of store.entries()) {
            if (v.expires_at <= nowMs) store.delete(k);
          }
          return { success: true };
        }
        if (q.startsWith('DELETE FROM email_otps WHERE email =') || q.startsWith('DELETE FROM mobile_otps WHERE phone =')) {
          db._storeFor(q).delete(this._params[0]);
          return { success: true };
        }
        if (q.startsWith('UPDATE email_otps SET attempts =') || q.startsWith('UPDATE mobile_otps SET attempts =')) {
          const [attempts, updatedAt, keyVal] = this._params;
          const row = db._storeFor(q).get(keyVal);
          if (row) {
            row.attempts = attempts;
            row.updated_at = updatedAt;
          }
          return { success: true };
        }
        throw new Error(`Unsupported run() query in mock D1: ${q}`);
      },
    };
  }
}

const textEncoder = new TextEncoder();

async function createTestCryptoFixtures() {
  const userTokenKeys = await crypto.webcrypto.subtle.generateKey(
    { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
    true,
    ['sign', 'verify']
  );
  const serviceAccountKeys = await crypto.webcrypto.subtle.generateKey(
    { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
    true,
    ['sign', 'verify']
  );

  const jwk = await crypto.webcrypto.subtle.exportKey('jwk', userTokenKeys.publicKey);
  jwk.kid = 'test-kid-1';
  jwk.alg = 'RS256';
  jwk.use = 'sig';

  const pkcs8 = await crypto.webcrypto.subtle.exportKey('pkcs8', serviceAccountKeys.privateKey);
  const b64 = Buffer.from(pkcs8).toString('base64').match(/.{1,64}/g).join('\n');
  const serviceAccountPem = `-----BEGIN PRIVATE KEY-----\n${b64}\n-----END PRIVATE KEY-----`;

  return { userTokenKeys, jwk, serviceAccountPem };
}

async function signFirebaseToken(privateKey, { uid, email, projectId, nowSec, expOffset = 3600 }) {
  const headerB64 = base64UrlEncode(textEncoder.encode(JSON.stringify({ alg: 'RS256', kid: 'test-kid-1', typ: 'JWT' })));
  const payloadB64 = base64UrlEncode(
    textEncoder.encode(
      JSON.stringify({
        iss: `https://securetoken.google.com/${projectId}`,
        aud: projectId,
        auth_time: nowSec - 10,
        user_id: uid,
        sub: uid,
        iat: nowSec - 10,
        exp: nowSec + expOffset,
        email,
        email_verified: false,
      })
    )
  );
  const input = `${headerB64}.${payloadB64}`;
  const sig = await crypto.webcrypto.subtle.sign('RSASSA-PKCS1-v1_5', privateKey, textEncoder.encode(input));
  return `${input}.${base64UrlEncode(sig)}`;
}

async function runTests() {
  resetCryptoCachesForTesting();
  resetFirebaseAdminCacheForTesting();

  const { userTokenKeys, jwk, serviceAccountPem } = await createTestCryptoFixtures();
  const projectId = 'jobportal-1c807';
  const uid = 'uid_seeker_101';
  const email = 'amar.patil@example.com';

  let currentNowMs = 1_796_640_000_000;
  let firebaseEmailVerifiedState = false;
  let firebasePasswordState = 'Initial@123';
  let lastSentOtp = null;
  let lastMobileOtp = null;
  let lastDoveSmsUrl = null;
  let lastBrevoRequest = null;
  let lastAdminUpdateCall = null;

  const mockFetch = async (url, init = {}) => {
    const u = String(url);
    if (u.startsWith('https://www.googleapis.com/service_accounts/v1/jwk/')) {
      return new Response(JSON.stringify({ keys: [jwk] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=3600' },
      });
    }
    if (u === 'https://oauth2.googleapis.com/token') {
      return new Response(JSON.stringify({ access_token: 'mock_sa_oauth_token', expires_in: 3600 }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    if (u === `https://identitytoolkit.googleapis.com/v1/projects/${projectId}/accounts:lookup`) {
      assert.equal(init.headers.Authorization, 'Bearer mock_sa_oauth_token');
      return new Response(
        JSON.stringify({
          users: [{ localId: uid, email, emailVerified: firebaseEmailVerifiedState, disabled: false }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (u === `https://identitytoolkit.googleapis.com/v1/projects/${projectId}/accounts:update`) {
      assert.equal(init.headers.Authorization, 'Bearer mock_sa_oauth_token');
      const body = JSON.parse(init.body);
      assert.equal(body.idToken, undefined, 'Must never pass OAuth token in idToken field');
      assert.equal(body.localId, uid);
      assert.equal(body.emailVerified, true);
      if (body.password) {
        firebasePasswordState = body.password;
      }
      lastAdminUpdateCall = body;
      firebaseEmailVerifiedState = true;
      return new Response(JSON.stringify({ localId: uid, email, emailVerified: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    if (u.startsWith('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword')) {
      const body = JSON.parse(init.body);
      if (body.email === email && body.password === firebasePasswordState) {
        return new Response(JSON.stringify({ localId: uid, email }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({ error: { message: 'INVALID_LOGIN_CREDENTIALS' } }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    if (u === 'https://api.brevo.com/v3/smtp/email') {
      assert.equal(init.headers['api-key'], 'test-brevo-key');
      lastBrevoRequest = JSON.parse(init.body);
      const match = /\b(\d{6})\b/.exec(lastBrevoRequest.textContent);
      lastSentOtp = match ? match[1] : null;
      return new Response(JSON.stringify({ messageId: '<msg-123>' }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    if (u.startsWith('https://mobicomm.dove-sms.com/submitsms.jsp')) {
      lastDoveSmsUrl = new URL(u);
      assert.equal(lastDoveSmsUrl.searchParams.get('user'), 'test-dove-user');
      assert.equal(lastDoveSmsUrl.searchParams.get('key'), 'test-dove-key');
      assert.equal(lastDoveSmsUrl.searchParams.get('senderid'), 'EXTSKL');
      const smsMsg = lastDoveSmsUrl.searchParams.get('message') || '';
      const match = /\b(\d{6})\b/.exec(smsMsg);
      lastMobileOtp = match ? match[1] : null;
      return new Response('sent success id=998877', { status: 200 });
    }
    throw new Error(`Unexpected fetch URL: ${u}`);
  };

  const db = new MockD1Database();
  const env = {
    DB: db,
    FIREBASE_PROJECT_ID: projectId,
    FIREBASE_WEB_API_KEY: 'test-web-api-key',
    FIREBASE_CLIENT_EMAIL: 'worker@jobportal-1c807.iam.gserviceaccount.com',
    FIREBASE_PRIVATE_KEY: serviceAccountPem,
    OTP_HMAC_SECRET: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
    BREVO_API_KEY: 'test-brevo-key',
    BREVO_SENDER_EMAIL: 'noreply@nexthire.local',
    BREVO_SENDER_NAME: 'NextHire Team',
    DOVE_SMS_USER: 'test-dove-user',
    DOVE_SMS_KEY: 'test-dove-key',
    DOVE_SMS_SENDER_ID: 'EXTSKL',
    DOVE_SMS_ACCUSAGE: '1',
    ALLOWED_ORIGINS: 'http://localhost:5173',
  };

  const worker = createWorkerApp({ fetchFn: mockFetch, nowFn: () => currentNowMs });
  const idToken = await signFirebaseToken(userTokenKeys.privateKey, {
    uid,
    email,
    projectId,
    nowSec: Math.floor(currentNowMs / 1000),
  });

  // 1. Send OTP succeeds & delivers exact template
  const sendRes = await worker.fetch(
    new Request('http://localhost:8787/api/otp/send', {
      method: 'POST',
      headers: { Authorization: `Bearer ${idToken}`, 'Content-Type': 'application/json', Origin: 'http://localhost:5173' },
      body: JSON.stringify({ email }),
    }),
    env
  );
  const sendJson = await sendRes.json();
  assert.equal(sendRes.status, 200);
  assert.equal(sendJson.success, true);
  assert.equal(sendJson.otp, undefined, 'OTP must never be returned in HTTP response');
  assert.equal(lastBrevoRequest.subject, 'Verify your NextHire Account');
  assert.match(lastSentOtp, /^\d{6}$/);
  assert.ok(db.emailOtps.get(email));
  assert.ok(!db.emailOtps.get(email).otp_hash.includes(lastSentOtp), 'Stored hash must never contain plain-text OTP');
  console.log('PASS 1: Worker sends 6-digit OTP via Brevo with exact template & hashed D1 row');

  // 2. Rejects mismatched email ownership
  const mismatchRes = await worker.fetch(
    new Request('http://localhost:8787/api/otp/send', {
      method: 'POST',
      headers: { Authorization: `Bearer ${idToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'attacker@example.com' }),
    }),
    env
  );
  assert.equal(mismatchRes.status, 403);
  console.log('PASS 2: Rejects client attempt to verify an email not owned by UID');

  // 3. Enforces 60-second resend cooldown
  currentNowMs += 20_000;
  const cooldownRes = await worker.fetch(
    new Request('http://localhost:8787/api/otp/send', {
      method: 'POST',
      headers: { Authorization: `Bearer ${idToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    }),
    env
  );
  const cooldownJson = await cooldownRes.json();
  assert.equal(cooldownRes.status, 429);
  assert.equal(cooldownJson.code, 'RESEND_COOLDOWN');
  assert.equal(cooldownJson.retryAfterSeconds, 40);
  console.log('PASS 3: Enforces 60-second resend cooldown');

  // 4. Enforces max 5 incorrect attempts
  const wrongOtp = lastSentOtp === '111111' ? '222222' : '111111';
  for (let i = 1; i <= 4; i += 1) {
    const r = await worker.fetch(
      new Request('http://localhost:8787/api/otp/verify', {
        method: 'POST',
        headers: { Authorization: `Bearer ${idToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ otp: wrongOtp }),
      }),
      env
    );
    assert.equal(r.status, 401);
    const j = await r.json();
    assert.equal(j.remainingAttempts, 5 - i);
  }
  const fifthRes = await worker.fetch(
    new Request('http://localhost:8787/api/otp/verify', {
      method: 'POST',
      headers: { Authorization: `Bearer ${idToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ otp: wrongOtp }),
    }),
    env
  );
  assert.equal(fifthRes.status, 429);
  assert.equal(db.emailOtps.has(email), false, 'OTP row must be deleted after 5 incorrect attempts');
  console.log('PASS 4: Enforces max 5 incorrect attempts and invalidates OTP');

  // 5. Enforces 5-minute expiry after resend
  currentNowMs += 50_000;
  const resendRes = await worker.fetch(
    new Request('http://localhost:8787/api/otp/send', {
      method: 'POST',
      headers: { Authorization: `Bearer ${idToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    }),
    env
  );
  assert.equal(resendRes.status, 200);
  const expiredOtp = lastSentOtp;
  currentNowMs += 5 * 60 * 1000 + 1000;
  const expiredVerifyRes = await worker.fetch(
    new Request('http://localhost:8787/api/otp/verify', {
      method: 'POST',
      headers: { Authorization: `Bearer ${idToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ otp: expiredOtp }),
    }),
    env
  );
  assert.equal(expiredVerifyRes.status, 400);
  assert.equal((await expiredVerifyRes.json()).code, 'OTP_EXPIRED');
  console.log('PASS 5: Enforces 5-minute OTP expiry');

  // 6. Successful verification updates Firebase Auth via Admin REST API
  const freshToken = await signFirebaseToken(userTokenKeys.privateKey, {
    uid,
    email,
    projectId,
    nowSec: Math.floor(currentNowMs / 1000),
  });
  const send3Res = await worker.fetch(
    new Request('http://localhost:8787/api/otp/send', {
      method: 'POST',
      headers: { Authorization: `Bearer ${freshToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    }),
    env
  );
  assert.equal(send3Res.status, 200);
  const verifyOkRes = await worker.fetch(
    new Request('http://localhost:8787/api/otp/verify', {
      method: 'POST',
      headers: { Authorization: `Bearer ${freshToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ otp: lastSentOtp }),
    }),
    env
  );
  const verifyOkJson = await verifyOkRes.json();
  assert.equal(verifyOkRes.status, 200);
  assert.equal(verifyOkJson.emailVerified, true);
  assert.deepEqual(lastAdminUpdateCall, { localId: uid, emailVerified: true });
  assert.equal(db.emailOtps.has(email), false);
  console.log('PASS 6: Successful OTP verification calls Admin REST accounts:update and clears OTP');

  // 7. Mobile SMS OTP flow: send, Wrong OTP message, and verify
  const mobile = '9876543210';
  const mobileSendRes = await worker.fetch(
    new Request('http://localhost:8787/api/otp/mobile/send', {
      method: 'POST',
      headers: { Authorization: `Bearer ${freshToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ mobile }),
    }),
    env
  );
  const mobileSendJson = await mobileSendRes.json();
  assert.equal(mobileSendRes.status, 200);
  assert.equal(mobileSendJson.mobile, mobile);
  assert.equal(lastDoveSmsUrl.searchParams.get('mobile'), `+91${mobile}`);
  assert.match(lastMobileOtp, /^\d{6}$/);

  const wrongMobileOtp = lastMobileOtp === '111111' ? '222222' : '111111';
  const wrongMobileRes = await worker.fetch(
    new Request('http://localhost:8787/api/otp/mobile/verify', {
      method: 'POST',
      headers: { Authorization: `Bearer ${freshToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ mobile, otp: wrongMobileOtp }),
    }),
    env
  );
  const wrongMobileJson = await wrongMobileRes.json();
  assert.equal(wrongMobileRes.status, 401);
  assert.match(wrongMobileJson.message, /Wrong OTP/);
  assert.equal(wrongMobileJson.remainingAttempts, 4);

  const okMobileRes = await worker.fetch(
    new Request('http://localhost:8787/api/otp/mobile/verify', {
      method: 'POST',
      headers: { Authorization: `Bearer ${freshToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ mobile, otp: lastMobileOtp }),
    }),
    env
  );
  const okMobileJson = await okMobileRes.json();
  assert.equal(okMobileRes.status, 200);
  assert.equal(okMobileJson.mobileVerified, true);
  assert.equal(okMobileJson.mobile, mobile);
  assert.equal(db.mobileOtps.has(mobile), false);
  assert.equal(db.mobileAccounts.get(mobile)?.email, email);
  console.log('PASS 7: Mobile SMS OTP sends via Dove-SMS, returns Wrong OTP on mismatch, and links mobile account');

  // 8. Mobile + Password login
  const badLoginRes = await worker.fetch(
    new Request('http://localhost:8787/api/auth/mobile-login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mobile, password: 'WrongPassword' }),
    }),
    env
  );
  assert.equal(badLoginRes.status, 401);
  const badLoginJson = await badLoginRes.json();
  assert.equal(badLoginJson.email, undefined, 'Must never leak email on wrong password');

  const okLoginRes = await worker.fetch(
    new Request('http://localhost:8787/api/auth/mobile-login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mobile, password: firebasePasswordState }),
    }),
    env
  );
  assert.equal(okLoginRes.status, 200);
  assert.equal((await okLoginRes.json()).email, email);
  console.log('PASS 8: Mobile + Password login verifies credentials securely');

  // 9. Forgot Password via Mobile OTP -> Wrong OTP -> Verify -> Reset Password -> Login with New Password
  const forgotSendRes = await worker.fetch(
    new Request('http://localhost:8787/api/otp/mobile/forgot-send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mobile }),
    }),
    env
  );
  assert.equal(forgotSendRes.status, 200);
  const resetOtp = lastMobileOtp;

  const badForgotVerifyRes = await worker.fetch(
    new Request('http://localhost:8787/api/otp/mobile/forgot-verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mobile, otp: resetOtp === '333333' ? '444444' : '333333' }),
    }),
    env
  );
  assert.equal(badForgotVerifyRes.status, 401);
  assert.match((await badForgotVerifyRes.json()).message, /Wrong OTP/);

  const okForgotVerifyRes = await worker.fetch(
    new Request('http://localhost:8787/api/otp/mobile/forgot-verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mobile, otp: resetOtp }),
    }),
    env
  );
  const okForgotVerifyJson = await okForgotVerifyRes.json();
  assert.equal(okForgotVerifyRes.status, 200);
  assert.ok(okForgotVerifyJson.resetToken);

  const resetPwdRes = await worker.fetch(
    new Request('http://localhost:8787/api/otp/mobile/forgot-reset', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mobile, resetToken: okForgotVerifyJson.resetToken, newPassword: 'NewPass@456' }),
    }),
    env
  );
  assert.equal(resetPwdRes.status, 200);
  assert.equal(firebasePasswordState, 'NewPass@456');

  // Reusing single-use resetToken must fail
  const replayResetRes = await worker.fetch(
    new Request('http://localhost:8787/api/otp/mobile/forgot-reset', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mobile, resetToken: okForgotVerifyJson.resetToken, newPassword: 'HackPass@789' }),
    }),
    env
  );
  assert.equal(replayResetRes.status, 400);

  // Login succeeds with new password
  const newLoginRes = await worker.fetch(
    new Request('http://localhost:8787/api/auth/mobile-login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mobile, password: 'NewPass@456' }),
    }),
    env
  );
  assert.equal(newLoginRes.status, 200);
  console.log('PASS 9: Forgot Password sends SMS OTP, verifies, updates password, and rejects token replay');

  console.log('ALL_WORKER_TESTS_PASSED');
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
