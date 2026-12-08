const BREVO_SMTP_EMAIL_URL = 'https://api.brevo.com/v3/smtp/email';

export const buildNextHireOtpEmail = ({ recipientEmail, otp }) => {
  const subject = 'Verify your NextHire Account';
  const textContent = [
    'Hello,',
    '',
    'Your NextHire verification code is:',
    '',
    otp,
    '',
    'This code expires in 5 minutes.',
    '',
    'If you did not request this code, please ignore this email.',
    '',
    'Thank you,',
    'NextHire Team',
  ].join('\n');

  const htmlContent = `
    <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #0f172a; max-width: 520px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 10px; overflow: hidden;">
      <div style="background-color: #0f2a4a; padding: 20px 24px; color: #ffffff;">
        <h2 style="margin: 0; font-size: 20px;">NextHire</h2>
      </div>
      <div style="padding: 24px;">
        <p style="margin-top: 0;">Hello,</p>
        <p>Your NextHire verification code is:</p>
        <div style="margin: 20px 0; padding: 14px 18px; background: #f8fafc; border: 1px dashed #94a3b8; border-radius: 8px; text-align: center; font-size: 28px; font-weight: bold; letter-spacing: 6px; font-family: monospace; color: #0f2a4a;">
          ${otp}
        </div>
        <p>This code expires in 5 minutes.</p>
        <p style="color: #475569; font-size: 14px;">If you did not request this code, please ignore this email.</p>
        <p style="margin-bottom: 0;">Thank you,<br/>NextHire Team</p>
      </div>
    </div>
  `.trim();

  return {
    to: [{ email: recipientEmail }],
    subject,
    textContent,
    htmlContent,
  };
};

/**
 * Send custom 6-digit OTP transactional email via Brevo Free Plan REST API.
 * API key is strictly kept inside Cloudflare Worker Secrets.
 */
export const sendOtpViaBrevo = async ({ recipientEmail, otp, env, fetchFn = fetch }) => {
  if (!env?.BREVO_API_KEY || !env?.BREVO_SENDER_EMAIL) {
    throw new Error(
      'Brevo email service is not configured (set BREVO_API_KEY and BREVO_SENDER_EMAIL via Wrangler secrets).'
    );
  }

  const emailContent = buildNextHireOtpEmail({ recipientEmail, otp });
  const payload = {
    sender: {
      name: env.BREVO_SENDER_NAME || 'NextHire Team',
      email: env.BREVO_SENDER_EMAIL,
    },
    ...emailContent,
  };

  const res = await fetchFn(BREVO_SMTP_EMAIL_URL, {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      'api-key': env.BREVO_API_KEY,
    },
    body: JSON.stringify(payload),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      `Brevo email delivery failed (HTTP ${res.status}): ${data?.message || data?.code || 'unknown error'}`
    );
  }

  return {
    messageId: data?.messageId || null,
  };
};
