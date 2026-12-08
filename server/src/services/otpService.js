const crypto = require('crypto');

const OTP_EXPIRY_MS = 5 * 60 * 1000; // 5 minutes
const RESEND_COOLDOWN_MS = 30 * 1000; // 30 seconds
const MAX_VERIFY_ATTEMPTS = 5;

const isSmsConfigured = Boolean(
  process.env.SMS_PROVIDER &&
  process.env.SMS_API_KEY
);

// In-memory store keyed by normalized mobile digits
const otpStore = new Map();

// Clean up expired entries periodically without blocking process exit
const cleanupTimer = setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of otpStore.entries()) {
    if (entry.expiresAt <= now) {
      otpStore.delete(key);
    }
  }
}, 60 * 1000);
if (cleanupTimer.unref) {
  cleanupTimer.unref();
}

/**
 * Normalize a phone input to canonical digits for matching across formats
 * such as "+91 9876543210", "919876543210", "09876543210", or "9876543210".
 */
const normalizePhoneDigits = (rawPhone) => {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  return digits;
};

const isValidMobileDigits = (digits) => {
  return typeof digits === 'string' && digits.length >= 10 && digits.length <= 15;
};

const formatPhoneDisplay = (digits) => {
  if (!digits) return '';
  if (digits.length === 10) {
    return `+91 ${digits}`;
  }
  return `+${digits}`;
};

const hashOtp = (phoneDigits, otp) => {
  return crypto
    .createHash('sha256')
    .update(`${phoneDigits}:${String(otp).trim()}`)
    .digest('hex');
};

/**
 * Generate and dispatch a 6-digit OTP for mobile login
 */
const issueOtp = async (phoneDigits, userId) => {
  const now = Date.now();
  const existing = otpStore.get(phoneDigits);

  if (existing && existing.expiresAt > now && existing.resendAvailableAt > now) {
    const retryAfterSeconds = Math.ceil((existing.resendAvailableAt - now) / 1000);
    return {
      success: false,
      statusCode: 429,
      retryAfterSeconds,
      message: `Please wait ${retryAfterSeconds}s before requesting another OTP.`,
    };
  }

  const otp = crypto.randomInt(100000, 1000000).toString();
  const otpHash = hashOtp(phoneDigits, otp);

  otpStore.set(phoneDigits, {
    otpHash,
    userId,
    expiresAt: now + OTP_EXPIRY_MS,
    resendAvailableAt: now + RESEND_COOLDOWN_MS,
    attempts: 0,
  });

  const formattedPhone = formatPhoneDisplay(phoneDigits);

  if (!isSmsConfigured) {
    console.log(`[OTP SERVICE - Fallback Log] Mobile: ${formattedPhone} | OTP: ${otp} (valid 5m)`);
  } else {
    // Hook for real SMS provider integration (e.g. Twilio / MSG91)
    console.log(`[OTP SERVICE - ${process.env.SMS_PROVIDER}] Dispatched OTP to ${formattedPhone}`);
  }

  const isDevFallback = process.env.NODE_ENV !== 'production' && !isSmsConfigured;

  return {
    success: true,
    expiresInSeconds: Math.floor(OTP_EXPIRY_MS / 1000),
    resendAfterSeconds: Math.floor(RESEND_COOLDOWN_MS / 1000),
    mode: isSmsConfigured ? 'sms' : 'simulated',
    maskedPhone: formattedPhone.replace(/(\d{2})\d+(\d{2})$/, '$1******$2'),
    ...(isDevFallback ? { devOtp: otp } : {}),
  };
};

/**
 * Verify a 6-digit OTP for mobile login
 */
const verifyOtp = (phoneDigits, otpInput) => {
  const entry = otpStore.get(phoneDigits);
  const now = Date.now();

  if (!entry) {
    return {
      success: false,
      message: 'No active OTP found for this mobile number. Please request a new OTP.',
    };
  }

  if (entry.expiresAt <= now) {
    otpStore.delete(phoneDigits);
    return {
      success: false,
      message: 'OTP has expired. Please request a new OTP.',
    };
  }

  if (entry.attempts >= MAX_VERIFY_ATTEMPTS) {
    otpStore.delete(phoneDigits);
    return {
      success: false,
      message: 'Too many invalid OTP attempts. Please request a new OTP.',
    };
  }

  const cleanedOtp = String(otpInput || '').replace(/\D/g, '');
  if (cleanedOtp.length !== 6) {
    return {
      success: false,
      message: 'Please enter a valid 6-digit OTP.',
    };
  }

  const candidateHash = Buffer.from(hashOtp(phoneDigits, cleanedOtp), 'hex');
  const expectedHash = Buffer.from(entry.otpHash, 'hex');
  const isValid =
    candidateHash.length === expectedHash.length &&
    crypto.timingSafeEqual(candidateHash, expectedHash);

  if (!isValid) {
    entry.attempts += 1;
    const remainingAttempts = MAX_VERIFY_ATTEMPTS - entry.attempts;
    if (remainingAttempts <= 0) {
      otpStore.delete(phoneDigits);
      return {
        success: false,
        message: 'Too many invalid OTP attempts. Please request a new OTP.',
      };
    }
    return {
      success: false,
      message: `Invalid OTP. ${remainingAttempts} attempt${remainingAttempts === 1 ? '' : 's'} remaining.`,
    };
  }

  otpStore.delete(phoneDigits);
  return {
    success: true,
    userId: entry.userId,
  };
};

module.exports = {
  normalizePhoneDigits,
  isValidMobileDigits,
  formatPhoneDisplay,
  issueOtp,
  verifyOtp,
  isSmsConfigured,
};
