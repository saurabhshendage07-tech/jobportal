const nodemailer = require('nodemailer');

const hasSmtpConfig = Boolean(
  process.env.SMTP_HOST &&
  process.env.SMTP_USER &&
  process.env.SMTP_PASS
);

let transporter = null;

if (hasSmtpConfig) {
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT || '2525', 10),
    secure: process.env.SMTP_PORT === '465',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
}

/**
 * Send an email notification with graceful fallback
 */
const sendEmail = async ({ to, subject, html, text }) => {
  const from = process.env.SMTP_FROM || 'JobPortal <noreply@jobportal.com>';

  if (!hasSmtpConfig || !transporter) {
    console.log(`[EMAIL NOTICE - Fallback Log] To: ${to} | Subject: ${subject}`);
    console.log(`[EMAIL BODY PREVIEW]: ${text || '(HTML formatted)'}`);
    return {
      success: true,
      mode: 'simulated',
      message: 'SMTP credentials not configured. Email logged to system console.',
    };
  }

  try {
    const info = await transporter.sendMail({
      from,
      to,
      subject,
      text: text || '',
      html: html || text,
    });
    console.log(`[EMAIL SENT] ID: ${info.messageId} to ${to}`);
    return { success: true, messageId: info.messageId };
  } catch (err) {
    console.error(`[EMAIL ERROR] Failed to send email to ${to}:`, err.message);
    return { success: false, error: err.message };
  }
};

// Email Templates
const templates = {
  applicationSubmitted: (candidateName, jobTitle, companyName) => ({
    subject: `Application Received: ${jobTitle} at ${companyName}`,
    html: `
      <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #1e293b; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden;">
        <div style="background-color: #0f2a4a; padding: 24px; text-align: center; color: #ffffff;">
          <h2 style="margin: 0;">JobPortal</h2>
        </div>
        <div style="padding: 24px;">
          <h3>Hello ${candidateName},</h3>
          <p>Your application for <strong>${jobTitle}</strong> at <strong>${companyName}</strong> has been successfully submitted!</p>
          <p>The recruitment team will review your profile and credentials. You can monitor the progress of your application through your candidate dashboard.</p>
          <div style="margin: 24px 0; text-align: center;">
            <a href="${process.env.FRONTEND_URL || 'http://localhost:5173'}/seeker/applications" style="background-color: #0f2a4a; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">Track Application Status</a>
          </div>
          <p style="color: #64748b; font-size: 14px;">Best regards,<br/>The JobPortal Team</p>
        </div>
      </div>
    `,
  }),

  statusUpdate: (candidateName, jobTitle, companyName, newStatus) => ({
    subject: `Application Update: ${jobTitle} at ${companyName}`,
    html: `
      <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #1e293b; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden;">
        <div style="background-color: #0f2a4a; padding: 24px; text-align: center; color: #ffffff;">
          <h2 style="margin: 0;">JobPortal</h2>
        </div>
        <div style="padding: 24px;">
          <h3>Hello ${candidateName},</h3>
          <p>There is an update on your application for <strong>${jobTitle}</strong> at <strong>${companyName}</strong>.</p>
          <div style="background-color: #f1f5f9; border-left: 4px solid #0f2a4a; padding: 12px 16px; margin: 16px 0;">
            <strong>New Status:</strong> ${newStatus.replace('_', ' ')}
          </div>
          <p>Please check your dashboard for details and next steps.</p>
          <div style="margin: 24px 0; text-align: center;">
            <a href="${process.env.FRONTEND_URL || 'http://localhost:5173'}/seeker/applications" style="background-color: #0f2a4a; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">View Application Details</a>
          </div>
        </div>
      </div>
    `,
  }),

  interviewInvitation: (candidateName, jobTitle, companyName, scheduledAt, locationOrLink, notes) => ({
    subject: `Interview Scheduled: ${jobTitle} with ${companyName}`,
    html: `
      <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #1e293b; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden;">
        <div style="background-color: #0f2a4a; padding: 24px; text-align: center; color: #ffffff;">
          <h2 style="margin: 0;">JobPortal</h2>
        </div>
        <div style="padding: 24px;">
          <h3>Hello ${candidateName},</h3>
          <p>Congratulations! <strong>${companyName}</strong> has scheduled an interview with you for <strong>${jobTitle}</strong>.</p>
          <div style="background-color: #e0f2fe; border: 1px solid #bae6fd; border-radius: 6px; padding: 16px; margin: 16px 0;">
            <p style="margin: 0 0 8px 0;"><strong>Date & Time:</strong> ${new Date(scheduledAt).toLocaleString()}</p>
            <p style="margin: 0 0 8px 0;"><strong>Meeting Link / Location:</strong> <a href="${locationOrLink}">${locationOrLink}</a></p>
            ${notes ? `<p style="margin: 0;"><strong>Instructions:</strong> ${notes}</p>` : ''}
          </div>
          <p>Please ensure you are ready 5 minutes before the scheduled time.</p>
        </div>
      </div>
    `,
  }),

  paymentReceipt: (employerName, companyName, planName, amount, invoiceNumber) => ({
    subject: `Payment Receipt: ${planName} Subscription (${invoiceNumber})`,
    html: `
      <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #1e293b; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden;">
        <div style="background-color: #0f2a4a; padding: 24px; text-align: center; color: #ffffff;">
          <h2 style="margin: 0;">JobPortal</h2>
        </div>
        <div style="padding: 24px;">
          <h3>Hello ${employerName},</h3>
          <p>Thank you for purchasing the <strong>${planName}</strong> plan for <strong>${companyName}</strong>.</p>
          <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 16px; margin: 16px 0;">
            <p style="margin: 0 0 8px 0;"><strong>Invoice Number:</strong> ${invoiceNumber}</p>
            <p style="margin: 0 0 8px 0;"><strong>Amount Paid:</strong> ₹${(amount / 100).toLocaleString('en-IN')}</p>
            <p style="margin: 0;"><strong>Status:</strong> Successful (Verified)</p>
          </div>
          <p>Your job-posting credits have been activated immediately in your dashboard.</p>
        </div>
      </div>
    `,
  }),
};

module.exports = {
  sendEmail,
  templates,
  hasSmtpConfig,
};
