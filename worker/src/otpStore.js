import { timingSafeEqualHex } from './crypto.js';

export const OTP_EXPIRY_MS = 5 * 60 * 1000; // 5 minutes
export const RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds
export const MAX_OTP_ATTEMPTS = 5;

export const checkRateLimit = async (db, bucketKey, maxCount, windowMs, nowMs = Date.now()) => {
  const existing = await db
    .prepare('SELECT count, window_reset_at FROM rate_limits WHERE bucket_key = ?')
    .bind(bucketKey)
    .first();

  if (!existing || existing.window_reset_at <= nowMs) {
    await db
      .prepare(
        'INSERT INTO rate_limits (bucket_key, count, window_reset_at) VALUES (?, 1, ?) ON CONFLICT(bucket_key) DO UPDATE SET count = 1, window_reset_at = excluded.window_reset_at'
      )
      .bind(bucketKey, nowMs + windowMs)
      .run();
    return { allowed: true, remaining: maxCount - 1 };
  }

  if (existing.count >= maxCount) {
    const retryAfterSeconds = Math.max(1, Math.ceil((existing.window_reset_at - nowMs) / 1000));
    return {
      allowed: false,
      retryAfterSeconds,
      message: `Too many requests. Please wait ${retryAfterSeconds}s and try again.`,
    };
  }

  await db
    .prepare('UPDATE rate_limits SET count = count + 1 WHERE bucket_key = ?')
    .bind(bucketKey)
    .run();

  return { allowed: true, remaining: Math.max(0, maxCount - (existing.count + 1)) };
};

export const getResendCooldownRemaining = async (db, email, nowMs = Date.now()) => {
  const existing = await db
    .prepare('SELECT expires_at, resend_available_at FROM email_otps WHERE email = ?')
    .bind(email)
    .first();

  if (existing && existing.expires_at > nowMs && existing.resend_available_at > nowMs) {
    return Math.max(1, Math.ceil((existing.resend_available_at - nowMs) / 1000));
  }
  return 0;
};

export const saveOtpRecord = async (db, { email, uid, otpHash, nowMs = Date.now() }) => {
  const expiresAt = nowMs + OTP_EXPIRY_MS;
  const resendAvailableAt = nowMs + RESEND_COOLDOWN_MS;

  await db
    .prepare(
      `INSERT INTO email_otps (email, uid, otp_hash, expires_at, resend_available_at, attempts, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 0, ?, ?)
       ON CONFLICT(email) DO UPDATE SET
         uid = excluded.uid,
         otp_hash = excluded.otp_hash,
         expires_at = excluded.expires_at,
         resend_available_at = excluded.resend_available_at,
         attempts = 0,
         updated_at = excluded.updated_at`
    )
    .bind(email, uid, otpHash, expiresAt, resendAvailableAt, nowMs, nowMs)
    .run();

  // Opportunistic expired record cleanup
  await db.prepare('DELETE FROM email_otps WHERE expires_at <= ?').bind(nowMs).run();

  return {
    expiresInSeconds: Math.floor(OTP_EXPIRY_MS / 1000),
    resendAfterSeconds: Math.floor(RESEND_COOLDOWN_MS / 1000),
  };
};

export const deleteOtpRecord = async (db, email) => {
  await db.prepare('DELETE FROM email_otps WHERE email = ?').bind(email).run();
};

export const verifyAndConsumeOtpRecord = async (
  db,
  { email, uid, candidateHash, nowMs = Date.now() }
) => {
  const entry = await db
    .prepare('SELECT email, uid, otp_hash, expires_at, attempts FROM email_otps WHERE email = ?')
    .bind(email)
    .first();

  if (!entry) {
    return {
      ok: false,
      status: 400,
      code: 'OTP_NOT_FOUND',
      message: 'No active verification code found. Please click Resend OTP.',
    };
  }

  if (entry.uid !== uid) {
    return {
      ok: false,
      status: 403,
      code: 'UID_MISMATCH',
      message: 'This OTP belongs to a different authenticated user.',
    };
  }

  if (entry.expires_at <= nowMs) {
    await deleteOtpRecord(db, email);
    return {
      ok: false,
      status: 400,
      code: 'OTP_EXPIRED',
      message: 'Your 6-digit verification code has expired (5-minute limit). Please request a new code.',
    };
  }

  if (entry.attempts >= MAX_OTP_ATTEMPTS) {
    await deleteOtpRecord(db, email);
    return {
      ok: false,
      status: 429,
      code: 'OTP_MAX_ATTEMPTS',
      message: 'Maximum incorrect attempts (5) reached. Please request a new verification code.',
    };
  }

  const matches = timingSafeEqualHex(candidateHash, entry.otp_hash);
  if (!matches) {
    const nextAttempts = entry.attempts + 1;
    const remainingAttempts = MAX_OTP_ATTEMPTS - nextAttempts;
    if (remainingAttempts <= 0) {
      await deleteOtpRecord(db, email);
      return {
        ok: false,
        status: 429,
        code: 'OTP_MAX_ATTEMPTS',
        remainingAttempts: 0,
        message: 'Incorrect code. Maximum 5 attempts reached — please request a new verification code.',
      };
    }

    await db
      .prepare('UPDATE email_otps SET attempts = ?, updated_at = ? WHERE email = ?')
      .bind(nextAttempts, nowMs, email)
      .run();

    return {
      ok: false,
      status: 401,
      code: 'OTP_INVALID',
      remainingAttempts,
      message: `Invalid verification code. ${remainingAttempts} attempt${remainingAttempts === 1 ? '' : 's'} remaining.`,
    };
  }

  await deleteOtpRecord(db, email);
  return { ok: true };
};
