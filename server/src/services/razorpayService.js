const Razorpay = require('razorpay');
const crypto = require('crypto');

const key_id = process.env.RAZORPAY_KEY_ID || 'rzp_test_sampleKey123';
const key_secret = process.env.RAZORPAY_KEY_SECRET || 'rzp_test_secretKey456';
const webhook_secret = process.env.RAZORPAY_WEBHOOK_SECRET || 'webhook_secret_789';

const isMockKey = key_id.includes('sampleKey') || !key_id || !key_secret;

let razorpayInstance = null;
if (!isMockKey) {
  try {
    razorpayInstance = new Razorpay({
      key_id,
      key_secret,
    });
  } catch (err) {
    console.warn('[RAZORPAY] Failed to instantiate real Razorpay SDK:', err.message);
  }
}

/**
 * Create an order in Razorpay (or mock order if in local test mode)
 */
const createOrder = async ({ amount, currency = 'INR', receipt, notes = {} }) => {
  // amount is in paise (1 INR = 100 paise)
  if (razorpayInstance) {
    return await razorpayInstance.orders.create({
      amount,
      currency,
      receipt,
      notes,
    });
  }

  // Simulated order for local development/testing without active live credentials
  const mockOrderId = `order_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  return {
    id: mockOrderId,
    entity: 'order',
    amount,
    amount_paid: 0,
    amount_due: amount,
    currency,
    receipt,
    status: 'created',
    attempts: 0,
    notes,
    created_at: Math.floor(Date.now() / 1000),
    isMock: true,
  };
};

/**
 * Verify Razorpay payment signature
 */
const verifyPaymentSignature = ({ razorpay_order_id, razorpay_payment_id, razorpay_signature }) => {
  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return false;
  }

  // If in mock/test demo mode and special test signature provided
  if (isMockKey && razorpay_signature.startsWith('sig_mock_')) {
    return true;
  }

  const generatedSignature = crypto
    .createHmac('sha256', key_secret)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest('hex');

  return generatedSignature === razorpay_signature;
};

/**
 * Verify webhook event signature
 */
const verifyWebhookSignature = (rawBody, signature) => {
  if (!signature || !webhook_secret) return false;
  const expectedSignature = crypto
    .createHmac('sha256', webhook_secret)
    .update(rawBody)
    .digest('hex');
  return expectedSignature === signature;
};

module.exports = {
  createOrder,
  verifyPaymentSignature,
  verifyWebhookSignature,
  key_id,
  isMockKey,
};
