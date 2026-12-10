import { base64UrlEncode, pemToArrayBuffer } from './crypto.js';

const textEncoder = new TextEncoder();

const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const IDENTITY_TOOLKIT_SCOPE = 'https://www.googleapis.com/auth/identitytoolkit';

// Isolate-level cache avoids re-importing the RSA private key or minting an OAuth token per request.
let cachedPrivateKeySource = null;
let cachedPrivateKey = null;
let cachedAccessToken = null;
let cachedAccessTokenExpiresAt = 0;

const getServiceAccountSigningKey = async (privateKeyPem) => {
  if (cachedPrivateKey && cachedPrivateKeySource === privateKeyPem) {
    return cachedPrivateKey;
  }
  const keyBuffer = pemToArrayBuffer(privateKeyPem);
  const imported = await crypto.subtle.importKey(
    'pkcs8',
    keyBuffer,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign']
  );
  cachedPrivateKeySource = privateKeyPem;
  cachedPrivateKey = imported;
  return imported;
};

/**
 * Mint a Google Cloud OAuth 2.0 access token from the least-privilege Service Account secret.
 * Never passes user tokens as Admin credentials and never embeds OAuth tokens into accounts:update body.
 */
export const getServiceAccountAccessToken = async (
  env,
  { fetchFn = fetch, nowMs = Date.now() } = {}
) => {
  if (cachedAccessToken && nowMs < cachedAccessTokenExpiresAt - 60 * 1000) {
    return cachedAccessToken;
  }

  if (!env?.FIREBASE_CLIENT_EMAIL || !env?.FIREBASE_PRIVATE_KEY || !env?.FIREBASE_PROJECT_ID) {
    throw new Error(
      'Firebase Service Account credentials (FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY) are missing on Worker.'
    );
  }

  const nowSec = Math.floor(nowMs / 1000);
  const headerB64 = base64UrlEncode(
    textEncoder.encode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))
  );
  const claimB64 = base64UrlEncode(
    textEncoder.encode(
      JSON.stringify({
        iss: env.FIREBASE_CLIENT_EMAIL,
        sub: env.FIREBASE_CLIENT_EMAIL,
        aud: GOOGLE_TOKEN_URL,
        scope: IDENTITY_TOOLKIT_SCOPE,
        iat: nowSec,
        exp: nowSec + 3600,
      })
    )
  );

  const signingInput = `${headerB64}.${claimB64}`;
  const signingKey = await getServiceAccountSigningKey(env.FIREBASE_PRIVATE_KEY);
  const sigBuffer = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    signingKey,
    textEncoder.encode(signingInput)
  );
  const assertion = `${signingInput}.${base64UrlEncode(sigBuffer)}`;

  const res = await fetchFn(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }).toString(),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.access_token) {
    throw new Error(
      `Google OAuth2 token exchange failed (HTTP ${res.status}): ${data?.error_description || data?.error || 'unknown error'}`
    );
  }

  cachedAccessToken = data.access_token;
  cachedAccessTokenExpiresAt = nowMs + (Number(data.expires_in) || 3600) * 1000;
  return cachedAccessToken;
};

/**
 * Authoritative Firebase Admin lookup via documented Identity Toolkit REST v1 projects.accounts.lookup.
 */
export const lookupFirebaseUserByUid = async (
  uid,
  env,
  { fetchFn = fetch, nowMs = Date.now() } = {}
) => {
  const accessToken = await getServiceAccountAccessToken(env, { fetchFn, nowMs });
  const url = `https://identitytoolkit.googleapis.com/v1/projects/${encodeURIComponent(env.FIREBASE_PROJECT_ID)}/accounts:lookup`;

  const res = await fetchFn(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ localId: [uid] }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      `Identity Toolkit lookup failed (HTTP ${res.status}): ${data?.error?.message || 'unknown error'}`
    );
  }

  const user = Array.isArray(data?.users) ? data.users[0] : null;
  if (!user) {
    throw new Error('Authenticated Firebase account not found.');
  }

  return {
    uid: user.localId,
    email: typeof user.email === 'string' ? user.email.trim().toLowerCase() : '',
    emailVerified: Boolean(user.emailVerified),
    disabled: Boolean(user.disabled),
  };
};

/**
 * Shared Firebase Admin REST v1 projects.accounts.update helper.
 */
const updateFirebaseAccount = async (
  uid,
  patchFields,
  env,
  { fetchFn = fetch, nowMs = Date.now() } = {}
) => {
  const accessToken = await getServiceAccountAccessToken(env, { fetchFn, nowMs });
  const url = `https://identitytoolkit.googleapis.com/v1/projects/${encodeURIComponent(env.FIREBASE_PROJECT_ID)}/accounts:update`;

  const res = await fetchFn(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      localId: uid,
      ...patchFields,
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.localId !== uid) {
    throw new Error(
      `Identity Toolkit account update failed (HTTP ${res.status}): ${data?.error?.message || 'unknown error'}`
    );
  }

  return {
    uid: data.localId,
    email: typeof data.email === 'string' ? data.email.trim().toLowerCase() : '',
    emailVerified: Boolean(data.emailVerified),
  };
};

/**
 * Documented Firebase Admin REST v1 projects.accounts.update to set emailVerified = true for localId.
 */
export const markFirebaseEmailVerified = async (
  uid,
  env,
  { fetchFn = fetch, nowMs = Date.now() } = {}
) => updateFirebaseAccount(uid, { emailVerified: true }, env, { fetchFn, nowMs });

/**
 * Update a user's Firebase Auth password via Admin REST v1 projects.accounts.update.
 */
export const updateFirebaseUserPassword = async (
  uid,
  newPassword,
  env,
  { fetchFn = fetch, nowMs = Date.now() } = {}
) =>
  updateFirebaseAccount(uid, { password: newPassword, emailVerified: true }, env, {
    fetchFn,
    nowMs,
  });

/**
 * Verify email + password credentials via Firebase Identity Toolkit signInWithPassword REST API.
 */
export const verifyFirebasePasswordWithRestApi = async (
  email,
  password,
  apiKey,
  { fetchFn = fetch } = {}
) => {
  if (!apiKey) {
    throw new Error('FIREBASE_WEB_API_KEY is not configured on Worker.');
  }
  const url = `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(apiKey)}`;
  const res = await fetchFn(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email,
      password,
      returnSecureToken: false,
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (res.ok) {
    return { valid: true };
  }

  const errCode = data?.error?.message || '';
  if (
    errCode === 'INVALID_LOGIN_CREDENTIALS' ||
    errCode === 'INVALID_PASSWORD' ||
    errCode === 'EMAIL_NOT_FOUND'
  ) {
    return { valid: false, code: 'INVALID_CREDENTIALS' };
  }
  if (errCode === 'USER_DISABLED') {
    return { valid: false, code: 'USER_DISABLED' };
  }
  if (errCode.includes('TOO_MANY_ATTEMPTS_TRY_LATER')) {
    return { valid: false, code: 'TOO_MANY_ATTEMPTS' };
  }

  throw new Error(`Password verification failed (HTTP ${res.status}): ${errCode || 'unknown error'}`);
};

export const resetFirebaseAdminCacheForTesting = () => {
  cachedPrivateKeySource = null;
  cachedPrivateKey = null;
  cachedAccessToken = null;
  cachedAccessTokenExpiresAt = 0;
};
