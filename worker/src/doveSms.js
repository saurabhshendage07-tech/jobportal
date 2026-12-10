const DOVE_SMS_ENDPOINT = 'https://mobicomm.dove-sms.com/submitsms.jsp';

/**
 * Normalize an Indian mobile number to canonical 10 digits (e.g. "9876543210").
 * Returns null if invalid.
 */
export const normalizeIndianMobile = (raw) => {
  const cleaned = String(raw || '').replace(/[\s()-]/g, '');
  const withoutCountry = cleaned.startsWith('+91')
    ? cleaned.slice(3)
    : cleaned.length === 12 && cleaned.startsWith('91')
      ? cleaned.slice(2)
      : cleaned.length === 11 && cleaned.startsWith('0')
        ? cleaned.slice(1)
        : cleaned;
  return /^[6-9]\d{9}$/.test(withoutCountry) ? withoutCountry : null;
};

/**
 * Send a 6-digit SMS OTP via Dove-SMS HTTP gateway.
 * Credentials are strictly read from Cloudflare Worker secrets.
 */
export const sendOtpViaDoveSms = async ({ mobile, otp, env, fetchFn = fetch }) => {
  if (!env?.DOVE_SMS_USER || !env?.DOVE_SMS_KEY || !env?.DOVE_SMS_SENDER_ID) {
    throw new Error(
      'Mobile SMS OTP service is not configured (set DOVE_SMS_USER, DOVE_SMS_KEY, and DOVE_SMS_SENDER_ID via Wrangler secrets).'
    );
  }

  const normalizedMobile = normalizeIndianMobile(mobile);
  if (!normalizedMobile) {
    throw new Error('Please enter a valid 10-digit Indian mobile number.');
  }

  const message = `Your Verification Code for login is ${otp}. - Expertskill Technology.`;
  const url = new URL(DOVE_SMS_ENDPOINT);
  url.searchParams.set('user', String(env.DOVE_SMS_USER).trim());
  url.searchParams.set('key', String(env.DOVE_SMS_KEY).trim());
  url.searchParams.set('mobile', `+91${normalizedMobile}`);
  url.searchParams.set('message', message);
  url.searchParams.set('accusage', String(env.DOVE_SMS_ACCUSAGE || '1').trim());
  url.searchParams.set('senderid', String(env.DOVE_SMS_SENDER_ID).trim());

  const res = await fetchFn(url.toString(), { method: 'GET' });
  const text = await res.text().catch(() => '');
  const normalized = text.trim().toLowerCase();

  const sentOk =
    res.ok &&
    (normalized.includes('success') ||
      normalized.includes('sent') ||
      normalized.includes('submitted'));

  if (!sentOk) {
    throw new Error(
      `SMS OTP delivery failed (HTTP ${res.status}): ${text.trim().slice(0, 120) || 'gateway rejected request'}`
    );
  }

  return {
    mobile: normalizedMobile,
    gatewayResponse: text.trim().slice(0, 120),
  };
};
