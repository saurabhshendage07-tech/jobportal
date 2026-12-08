const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

const FIREBASE_JWK_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

// Isolate-level caches keep repeated request CPU well under Cloudflare's 10ms Free Plan limit.
let cachedJwks = null;
let cachedJwksExpiresAt = 0;
const importedJwkKeys = new Map();

let cachedHmacSecret = null;
let cachedHmacKey = null;

export const base64UrlEncode = (input) => {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

export const base64UrlDecode = (str) => {
  const padded = String(str).replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLen));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
};

export const pemToArrayBuffer = (pem) => {
  const normalized = String(pem || '').replace(/\\n/g, '\n');
  const base64Body = normalized
    .replace(/-----BEGIN [^-]+-----/g, '')
    .replace(/-----END [^-]+-----/g, '')
    .replace(/\s+/g, '');
  if (!base64Body) {
    throw new Error('Service account private key is missing or invalid.');
  }
  const binary = atob(base64Body);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
};

/**
 * Generate a cryptographically uniform 6-digit OTP (100000 - 999999) via rejection sampling.
 */
export const generateSixDigitOtp = () => {
  const range = 900000;
  const maxValid = Math.floor(0xffffffff / range) * range;
  const buf = new Uint32Array(1);
  while (true) {
    crypto.getRandomValues(buf);
    if (buf[0] < maxValid) {
      return String(100000 + (buf[0] % range));
    }
  }
};

export const hmacSha256Hex = async (secret, message) => {
  if (!secret || String(secret).length < 16) {
    throw new Error('OTP_HMAC_SECRET is missing or too short.');
  }
  if (!cachedHmacKey || cachedHmacSecret !== secret) {
    cachedHmacSecret = secret;
    cachedHmacKey = await crypto.subtle.importKey(
      'raw',
      textEncoder.encode(secret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign']
    );
  }
  const signature = await crypto.subtle.sign('HMAC', cachedHmacKey, textEncoder.encode(message));
  const bytes = new Uint8Array(signature);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
};

export const timingSafeEqualHex = (hexA, hexB) => {
  const a = String(hexA || '').toLowerCase();
  const b = String(hexB || '').toLowerCase();
  if (a.length === 0 || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
};

const fetchFirebaseJwks = async (fetchFn = fetch, nowMs = Date.now()) => {
  if (cachedJwks && nowMs < cachedJwksExpiresAt) {
    return cachedJwks;
  }
  const res = await fetchFn(FIREBASE_JWK_URL);
  if (!res.ok) {
    throw new Error(`Failed to fetch Firebase public JWKs (HTTP ${res.status}).`);
  }
  const cacheControl = res.headers?.get?.('cache-control') || '';
  const maxAgeMatch = /max-age=(\d+)/i.exec(cacheControl);
  const maxAgeSec = maxAgeMatch ? Math.max(60, parseInt(maxAgeMatch[1], 10)) : 3600;
  const payload = await res.json();
  if (!Array.isArray(payload?.keys)) {
    throw new Error('Invalid Firebase JWK response.');
  }
  cachedJwks = payload.keys;
  cachedJwksExpiresAt = nowMs + maxAgeSec * 1000;
  importedJwkKeys.clear();
  return cachedJwks;
};

const getPublicKeyForKid = async (kid, fetchFn, nowMs) => {
  let keys = await fetchFirebaseJwks(fetchFn, nowMs);
  if (!importedJwkKeys.has(kid)) {
    let jwk = keys.find((k) => k.kid === kid && k.alg === 'RS256');
    if (!jwk) {
      // Key rotation fallback: force-refresh JWKs once
      cachedJwksExpiresAt = 0;
      keys = await fetchFirebaseJwks(fetchFn, nowMs);
      jwk = keys.find((k) => k.kid === kid && k.alg === 'RS256');
    }
    if (!jwk) {
      throw new Error('Firebase ID token signing key not recognized.');
    }
    const cryptoKey = await crypto.subtle.importKey(
      'jwk',
      jwk,
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify']
    );
    importedJwkKeys.set(kid, cryptoKey);
  }
  return importedJwkKeys.get(kid);
};

/**
 * Cryptographically verify a Firebase Auth ID token (RS256) and strictly validate claims.
 */
export const verifyFirebaseIdToken = async (
  idToken,
  projectId,
  { fetchFn = fetch, nowMs = Date.now(), jwkKeyOverride = null } = {}
) => {
  if (!idToken || typeof idToken !== 'string') {
    throw new Error('Missing Firebase ID token.');
  }
  if (!projectId) {
    throw new Error('FIREBASE_PROJECT_ID is not configured on Worker.');
  }
  const parts = idToken.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed Firebase ID token.');
  }

  let header;
  let payload;
  try {
    header = JSON.parse(textDecoder.decode(base64UrlDecode(parts[0])));
    payload = JSON.parse(textDecoder.decode(base64UrlDecode(parts[1])));
  } catch {
    throw new Error('Unable to decode Firebase ID token.');
  }

  if (header?.alg !== 'RS256' || !header?.kid) {
    throw new Error('Unsupported Firebase ID token header.');
  }

  const nowSec = Math.floor(nowMs / 1000);
  if (payload?.aud !== projectId) {
    throw new Error('Firebase ID token audience mismatch.');
  }
  if (payload?.iss !== `https://securetoken.google.com/${projectId}`) {
    throw new Error('Firebase ID token issuer mismatch.');
  }
  if (typeof payload?.sub !== 'string' || payload.sub.length === 0 || payload.sub.length > 128) {
    throw new Error('Firebase ID token subject (UID) is invalid.');
  }
  if (typeof payload?.exp !== 'number' || payload.exp <= nowSec) {
    throw new Error('Firebase ID token has expired. Please sign in again.');
  }
  if (typeof payload?.iat !== 'number' || payload.iat > nowSec + 60) {
    throw new Error('Firebase ID token issued-at timestamp is invalid.');
  }
  if (typeof payload?.auth_time !== 'number' || payload.auth_time > nowSec + 60) {
    throw new Error('Firebase ID token auth_time claim is invalid.');
  }

  const signingInput = textEncoder.encode(`${parts[0]}.${parts[1]}`);
  const signatureBytes = base64UrlDecode(parts[2]);

  const publicKey = jwkKeyOverride || (await getPublicKeyForKid(header.kid, fetchFn, nowMs));
  const verified = await crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5',
    publicKey,
    signatureBytes,
    signingInput
  );
  if (!verified) {
    throw new Error('Invalid Firebase ID token signature.');
  }

  return {
    uid: payload.sub,
    email: typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '',
    emailVerified: Boolean(payload.email_verified),
  };
};

export const resetCryptoCachesForTesting = () => {
  cachedJwks = null;
  cachedJwksExpiresAt = 0;
  importedJwkKeys.clear();
  cachedHmacSecret = null;
  cachedHmacKey = null;
};
