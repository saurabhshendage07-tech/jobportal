import { generateSixDigitOtp, hmacSha256Hex, verifyFirebaseIdToken } from './crypto.js';
import { lookupFirebaseUserByUid, markFirebaseEmailVerified } from './firebaseAdmin.js';
import { sendOtpViaBrevo } from './brevo.js';
import {
  checkRateLimit,
  deleteOtpRecord,
  getResendCooldownRemaining,
  saveOtpRecord,
  verifyAndConsumeOtpRecord,
} from './otpStore.js';

const isLocalOrigin = (origin) => /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);

const getCorsHeaders = (request, env) => {
  const origin = request.headers.get('Origin') || '';
  const allowedList = String(env?.ALLOWED_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  const allowsLocalhost = allowedList.some((o) => isLocalOrigin(o));
  const allowOrigin =
    allowedList.includes(origin) || (allowsLocalhost && isLocalOrigin(origin))
      ? origin
      : allowedList[0] || '*';

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
};

const getMissingWorkerSecrets = (env) => {
  const required = [
    'BREVO_API_KEY',
    'BREVO_SENDER_EMAIL',
    'OTP_HMAC_SECRET',
    'FIREBASE_PROJECT_ID',
    'FIREBASE_CLIENT_EMAIL',
    'FIREBASE_PRIVATE_KEY',
  ];
  return required.filter((key) => !env?.[key] || !String(env[key]).trim());
};

const jsonResponse = (data, status, corsHeaders) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      ...corsHeaders,
    },
  });

const getClientIp = (request) =>
  request.headers.get('CF-Connecting-IP') ||
  request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ||
  'local-dev';

const extractBearerToken = (request) => {
  const header = request.headers.get('Authorization') || '';
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  return match ? match[1].trim() : '';
};

const parseJsonBody = async (request) => {
  try {
    return await request.json();
  } catch {
    return {};
  }
};

export const createWorkerApp = ({
  fetchFn = fetch,
  nowFn = () => Date.now(),
  jwkKeyOverride = null,
} = {}) => ({
  async fetch(request, env) {
    const corsHeaders = getCorsHeaders(request, env);
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    const url = new URL(request.url);
    const pathname = url.pathname;

    if (request.method === 'GET' && pathname === '/api/health') {
      const missingSecrets = getMissingWorkerSecrets(env);
      return jsonResponse(
        {
          success: true,
          service: 'nexthire-email-otp-worker',
          projectId: env?.FIREBASE_PROJECT_ID || null,
          ready: Boolean(env?.DB) && missingSecrets.length === 0,
          checks: {
            d1Bound: Boolean(env?.DB),
            brevoConfigured: Boolean(env?.BREVO_API_KEY && env?.BREVO_SENDER_EMAIL),
            hmacSecretConfigured: Boolean(env?.OTP_HMAC_SECRET),
            firebaseAdminConfigured: Boolean(
              env?.FIREBASE_PROJECT_ID && env?.FIREBASE_CLIENT_EMAIL && env?.FIREBASE_PRIVATE_KEY
            ),
          },
          missingSecrets,
          timestamp: new Date(nowFn()).toISOString(),
        },
        200,
        corsHeaders
      );
    }

    if (!env?.DB) {
      return jsonResponse(
        { success: false, message: 'Cloudflare D1 database binding (DB) is not configured.' },
        500,
        corsHeaders
      );
    }

    if (
      request.method !== 'POST' ||
      (pathname !== '/api/otp/send' && pathname !== '/api/otp/verify')
    ) {
      return jsonResponse({ success: false, message: 'Not found.' }, 404, corsHeaders);
    }

    const missingSecrets = getMissingWorkerSecrets(env);
    if (missingSecrets.length > 0) {
      return jsonResponse(
        {
          success: false,
          code: 'WORKER_SECRETS_MISSING',
          message: `Email OTP backend missing configuration (${missingSecrets.join(', ')}). Copy worker/.dev.vars.example to worker/.dev.vars and configure secrets.`,
        },
        500,
        corsHeaders
      );
    }

    const nowMs = nowFn();
    const clientIp = getClientIp(request);

    // 1. Authenticate caller via Firebase ID token (cryptographic RS256 verification)
    const idToken = extractBearerToken(request);
    let tokenUser;
    try {
      tokenUser = await verifyFirebaseIdToken(idToken, env.FIREBASE_PROJECT_ID, {
        fetchFn,
        nowMs,
        jwkKeyOverride,
      });
    } catch (err) {
      return jsonResponse(
        { success: false, code: 'INVALID_AUTH_TOKEN', message: err.message || 'Unauthorized.' },
        401,
        corsHeaders
      );
    }

    // 2. Authoritative Firebase Admin lookup: restrict OTP exclusively to email owned by this UID
    let authUser;
    try {
      authUser = await lookupFirebaseUserByUid(tokenUser.uid, env, { fetchFn, nowMs });
    } catch (err) {
      return jsonResponse(
        {
          success: false,
          code: 'FIREBASE_ADMIN_ERROR',
          message: err.message || 'Unable to verify Firebase user profile.',
        },
        502,
        corsHeaders
      );
    }

    if (authUser.disabled) {
      return jsonResponse(
        { success: false, code: 'ACCOUNT_DISABLED', message: 'This user account is disabled.' },
        403,
        corsHeaders
      );
    }

    if (!authUser.email) {
      return jsonResponse(
        {
          success: false,
          code: 'EMAIL_MISSING',
          message: 'No email address is associated with this authenticated account.',
        },
        400,
        corsHeaders
      );
    }

    const body = await parseJsonBody(request);
    if (body?.email && String(body.email).trim().toLowerCase() !== authUser.email) {
      return jsonResponse(
        {
          success: false,
          code: 'EMAIL_OWNERSHIP_MISMATCH',
          message: 'Email verification is restricted strictly to your authenticated Firebase email address.',
        },
        403,
        corsHeaders
      );
    }

    if (authUser.emailVerified) {
      return jsonResponse(
        {
          success: true,
          alreadyVerified: true,
          email: authUser.email,
          uid: authUser.uid,
          message: 'Email address is already verified.',
        },
        200,
        corsHeaders
      );
    }

    if (pathname === '/api/otp/send') {
      // Rate limit per IP (10 sends/hour) & per UID (5 sends/15 min) to protect Brevo Free quota (300/day)
      const ipLimit = await checkRateLimit(env.DB, `send:ip:${clientIp}`, 10, 60 * 60 * 1000, nowMs);
      if (!ipLimit.allowed) {
        return jsonResponse(
          {
            success: false,
            code: 'RATE_LIMITED',
            retryAfterSeconds: ipLimit.retryAfterSeconds,
            message: ipLimit.message,
          },
          429,
          corsHeaders
        );
      }

      const uidLimit = await checkRateLimit(
        env.DB,
        `send:uid:${authUser.uid}`,
        5,
        15 * 60 * 1000,
        nowMs
      );
      if (!uidLimit.allowed) {
        return jsonResponse(
          {
            success: false,
            code: 'RATE_LIMITED',
            retryAfterSeconds: uidLimit.retryAfterSeconds,
            message: uidLimit.message,
          },
          429,
          corsHeaders
        );
      }

      // Enforce 60-second resend cooldown
      const cooldownSeconds = await getResendCooldownRemaining(env.DB, authUser.email, nowMs);
      if (cooldownSeconds > 0) {
        return jsonResponse(
          {
            success: false,
            code: 'RESEND_COOLDOWN',
            retryAfterSeconds: cooldownSeconds,
            message: `Please wait ${cooldownSeconds}s before requesting a new OTP.`,
          },
          429,
          corsHeaders
        );
      }

      const otp = generateSixDigitOtp();
      let otpHash;
      try {
        otpHash = await hmacSha256Hex(env.OTP_HMAC_SECRET, `${authUser.uid}:${authUser.email}:${otp}`);
      } catch (err) {
        return jsonResponse(
          { success: false, code: 'SERVER_CONFIG_ERROR', message: err.message },
          500,
          corsHeaders
        );
      }

      const timing = await saveOtpRecord(env.DB, {
        email: authUser.email,
        uid: authUser.uid,
        otpHash,
        nowMs,
      });

      try {
        await sendOtpViaBrevo({
          recipientEmail: authUser.email,
          otp,
          env,
          fetchFn,
        });
      } catch (err) {
        await deleteOtpRecord(env.DB, authUser.email).catch(() => {});
        return jsonResponse(
          {
            success: false,
            code: 'EMAIL_SEND_FAILED',
            message: err.message || 'Could not send verification email via Brevo.',
          },
          502,
          corsHeaders
        );
      }

      return jsonResponse(
        {
          success: true,
          email: authUser.email,
          expiresInSeconds: timing.expiresInSeconds,
          resendAfterSeconds: timing.resendAfterSeconds,
          message: `A 6-digit verification code has been sent to ${authUser.email}.`,
        },
        200,
        corsHeaders
      );
    }

    // POST /api/otp/verify
    const verifyIpLimit = await checkRateLimit(
      env.DB,
      `verify:ip:${clientIp}`,
      20,
      15 * 60 * 1000,
      nowMs
    );
    if (!verifyIpLimit.allowed) {
      return jsonResponse(
        {
          success: false,
          code: 'RATE_LIMITED',
          retryAfterSeconds: verifyIpLimit.retryAfterSeconds,
          message: verifyIpLimit.message,
        },
        429,
        corsHeaders
      );
    }

    const cleanOtp = String(body?.otp || '').trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      return jsonResponse(
        { success: false, code: 'INVALID_OTP_FORMAT', message: 'Please enter a valid 6-digit OTP code.' },
        400,
        corsHeaders
      );
    }

    let candidateHash;
    try {
      candidateHash = await hmacSha256Hex(
        env.OTP_HMAC_SECRET,
        `${authUser.uid}:${authUser.email}:${cleanOtp}`
      );
    } catch (err) {
      return jsonResponse(
        { success: false, code: 'SERVER_CONFIG_ERROR', message: err.message },
        500,
        corsHeaders
      );
    }

    const result = await verifyAndConsumeOtpRecord(env.DB, {
      email: authUser.email,
      uid: authUser.uid,
      candidateHash,
      nowMs,
    });

    if (!result.ok) {
      return jsonResponse(
        {
          success: false,
          code: result.code,
          remainingAttempts: result.remainingAttempts,
          message: result.message,
        },
        result.status,
        corsHeaders
      );
    }

    // Set emailVerified = true in Firebase Auth using Service Account Admin REST API
    try {
      const updatedUser = await markFirebaseEmailVerified(authUser.uid, env, { fetchFn, nowMs });
      return jsonResponse(
        {
          success: true,
          emailVerified: updatedUser.emailVerified,
          uid: updatedUser.uid,
          email: updatedUser.email,
          verifiedAt: new Date(nowMs).toISOString(),
          message: 'Email verified successfully!',
        },
        200,
        corsHeaders
      );
    } catch (err) {
      return jsonResponse(
        {
          success: false,
          code: 'FIREBASE_UPDATE_FAILED',
          message: err.message || 'OTP matched, but failed to update Firebase verification status.',
        },
        502,
        corsHeaders
      );
    }
  },
});

export default createWorkerApp();
