import { generateSixDigitOtp, hmacSha256Hex, verifyFirebaseIdToken } from './crypto.js';
import { lookupFirebaseUserByUid, markFirebaseEmailVerified } from './firebaseAdmin.js';
import { sendOtpViaBrevo } from './brevo.js';
import { normalizeIndianMobile, sendOtpViaDoveSms } from './doveSms.js';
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

const CORE_SECRETS = [
  'OTP_HMAC_SECRET',
  'FIREBASE_PROJECT_ID',
  'FIREBASE_CLIENT_EMAIL',
  'FIREBASE_PRIVATE_KEY',
];
const EMAIL_SECRETS = ['BREVO_API_KEY', 'BREVO_SENDER_EMAIL'];
const MOBILE_SECRETS = ['DOVE_SMS_USER', 'DOVE_SMS_KEY', 'DOVE_SMS_SENDER_ID'];

const getMissingSecrets = (env, keys) =>
  keys.filter((key) => !env?.[key] || !String(env[key]).trim());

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

const ROUTE_CONFIG = {
  '/api/otp/send': { channel: 'EMAIL', action: 'SEND' },
  '/api/otp/verify': { channel: 'EMAIL', action: 'VERIFY' },
  '/api/otp/mobile/send': { channel: 'MOBILE', action: 'SEND' },
  '/api/otp/mobile/verify': { channel: 'MOBILE', action: 'VERIFY' },
};

const rateLimitedResponse = (limitResult, corsHeaders) =>
  jsonResponse(
    {
      success: false,
      code: 'RATE_LIMITED',
      retryAfterSeconds: limitResult.retryAfterSeconds,
      message: limitResult.message,
    },
    429,
    corsHeaders
  );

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
      const missingSecrets = getMissingSecrets(env, [...CORE_SECRETS, ...EMAIL_SECRETS]);
      const missingMobileSecrets = getMissingSecrets(env, MOBILE_SECRETS);
      return jsonResponse(
        {
          success: true,
          service: 'nexthire-email-otp-worker',
          projectId: env?.FIREBASE_PROJECT_ID || null,
          ready: Boolean(env?.DB) && missingSecrets.length === 0,
          mobileReady: Boolean(env?.DB) && missingMobileSecrets.length === 0 && getMissingSecrets(env, CORE_SECRETS).length === 0,
          checks: {
            d1Bound: Boolean(env?.DB),
            brevoConfigured: Boolean(env?.BREVO_API_KEY && env?.BREVO_SENDER_EMAIL),
            doveSmsConfigured: missingMobileSecrets.length === 0,
            hmacSecretConfigured: Boolean(env?.OTP_HMAC_SECRET),
            firebaseAdminConfigured: Boolean(
              env?.FIREBASE_PROJECT_ID && env?.FIREBASE_CLIENT_EMAIL && env?.FIREBASE_PRIVATE_KEY
            ),
          },
          missingSecrets,
          missingMobileSecrets,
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

    const route = request.method === 'POST' ? ROUTE_CONFIG[pathname] : null;
    if (!route) {
      return jsonResponse({ success: false, message: 'Not found.' }, 404, corsHeaders);
    }

    const isMobile = route.channel === 'MOBILE';
    const requiredSecrets = [
      ...CORE_SECRETS,
      ...(isMobile ? (route.action === 'SEND' ? MOBILE_SECRETS : []) : EMAIL_SECRETS),
    ];
    const missingSecrets = getMissingSecrets(env, requiredSecrets);
    if (missingSecrets.length > 0) {
      return jsonResponse(
        {
          success: false,
          code: 'WORKER_SECRETS_MISSING',
          message: `OTP backend missing configuration (${missingSecrets.join(', ')}). Configure secrets via Wrangler or worker/.dev.vars.`,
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

    // 2. Authoritative Firebase Admin lookup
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

    const body = await parseJsonBody(request);
    let targetKey;

    if (isMobile) {
      targetKey = normalizeIndianMobile(body?.mobile);
      if (!targetKey) {
        return jsonResponse(
          {
            success: false,
            code: 'INVALID_MOBILE_NUMBER',
            message: 'Please enter a valid 10-digit Indian mobile number.',
          },
          400,
          corsHeaders
        );
      }
    } else {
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
      targetKey = authUser.email;
    }

    if (route.action === 'SEND') {
      const prefix = isMobile ? 'send:mobile' : 'send';
      const ipLimit = await checkRateLimit(env.DB, `${prefix}:ip:${clientIp}`, 10, 60 * 60 * 1000, nowMs);
      if (!ipLimit.allowed) return rateLimitedResponse(ipLimit, corsHeaders);

      const uidLimit = await checkRateLimit(env.DB, `${prefix}:uid:${authUser.uid}`, 5, 15 * 60 * 1000, nowMs);
      if (!uidLimit.allowed) return rateLimitedResponse(uidLimit, corsHeaders);

      if (isMobile) {
        const phoneLimit = await checkRateLimit(
          env.DB,
          `${prefix}:phone:${targetKey}`,
          5,
          60 * 60 * 1000,
          nowMs
        );
        if (!phoneLimit.allowed) return rateLimitedResponse(phoneLimit, corsHeaders);
      }

      const cooldownSeconds = await getResendCooldownRemaining(env.DB, targetKey, nowMs, route.channel);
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
        otpHash = await hmacSha256Hex(env.OTP_HMAC_SECRET, `${authUser.uid}:${targetKey}:${otp}`);
      } catch (err) {
        return jsonResponse(
          { success: false, code: 'SERVER_CONFIG_ERROR', message: err.message },
          500,
          corsHeaders
        );
      }

      const timing = await saveOtpRecord(env.DB, {
        key: targetKey,
        target: route.channel,
        uid: authUser.uid,
        otpHash,
        nowMs,
      });

      try {
        if (isMobile) {
          await sendOtpViaDoveSms({ mobile: targetKey, otp, env, fetchFn });
        } else {
          await sendOtpViaBrevo({ recipientEmail: targetKey, otp, env, fetchFn });
        }
      } catch (err) {
        await deleteOtpRecord(env.DB, targetKey, route.channel).catch(() => {});
        return jsonResponse(
          {
            success: false,
            code: isMobile ? 'SMS_SEND_FAILED' : 'EMAIL_SEND_FAILED',
            message:
              err.message ||
              (isMobile
                ? 'Could not send verification SMS via Dove-SMS.'
                : 'Could not send verification email via Brevo.'),
          },
          502,
          corsHeaders
        );
      }

      return jsonResponse(
        {
          success: true,
          ...(isMobile ? { mobile: targetKey } : { email: targetKey }),
          expiresInSeconds: timing.expiresInSeconds,
          resendAfterSeconds: timing.resendAfterSeconds,
          message: isMobile
            ? `A 6-digit verification code has been sent to +91 ${targetKey}.`
            : `A 6-digit verification code has been sent to ${targetKey}.`,
        },
        200,
        corsHeaders
      );
    }

    // VERIFY
    const verifyPrefix = isMobile ? 'verify:mobile' : 'verify';
    const verifyIpLimit = await checkRateLimit(
      env.DB,
      `${verifyPrefix}:ip:${clientIp}`,
      20,
      15 * 60 * 1000,
      nowMs
    );
    if (!verifyIpLimit.allowed) return rateLimitedResponse(verifyIpLimit, corsHeaders);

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
        `${authUser.uid}:${targetKey}:${cleanOtp}`
      );
    } catch (err) {
      return jsonResponse(
        { success: false, code: 'SERVER_CONFIG_ERROR', message: err.message },
        500,
        corsHeaders
      );
    }

    const result = await verifyAndConsumeOtpRecord(env.DB, {
      key: targetKey,
      target: route.channel,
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

    // Mark Firebase Auth user verified so email_verified claim allows Firestore writes
    try {
      const updatedUser = await markFirebaseEmailVerified(authUser.uid, env, { fetchFn, nowMs });
      return jsonResponse(
        {
          success: true,
          emailVerified: updatedUser.emailVerified,
          ...(isMobile ? { mobileVerified: true, mobile: targetKey } : { email: updatedUser.email }),
          uid: updatedUser.uid,
          verifiedAt: new Date(nowMs).toISOString(),
          message: isMobile ? 'Mobile number verified successfully!' : 'Email verified successfully!',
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
