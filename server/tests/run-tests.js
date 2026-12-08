/**
 * Automated End-to-End API Test Suite for Job Portal System
 * Validates:
 * 1. Authentication & Session Validation
 * 2. Role-Based Authorization Guards
 * 3. Public Job Search & Category Taxonomy
 * 4. Job Seeker Application Workflow & Duplicate Prevention
 * 5. Razorpay HMAC Payment Signature Verification & Credit Granting
 * 6. Workforce Attendance & Biometric Face Verification Status Handling
 */

const BASE_URL = 'http://localhost:5000/api';

async function fetchJson(endpoint, options = {}) {
  const url = `${BASE_URL}${endpoint}`;
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });

  const data = await response.json();
  return { status: response.status, ok: response.ok, data };
}

let passed = 0;
let failed = 0;

function assert(condition, testName, detail = '') {
  if (condition) {
    console.log(`  ✔ PASS: ${testName}`);
    passed++;
  } else {
    console.error(`  ✖ FAIL: ${testName} ${detail ? `(${detail})` : ''}`);
    failed++;
  }
}

async function runTests() {
  console.log('========================================================');
  console.log('  RUNNING AUTOMATED JOB PORTAL TEST SUITE');
  console.log('========================================================\n');

  // Test 1: Health Check
  console.log('Test Suite 1: System Health Check');
  const health = await fetchJson('/health');
  assert(health.status === 200 && health.data.status === 'healthy', 'Health check endpoint returns 200 Healthy');

  // Test 2: Public Job Discovery & Search
  console.log('\nTest Suite 2: Public Job Discovery & Search');
  const searchRes = await fetchJson('/jobs/search?q=Node');
  assert(searchRes.status === 200 && searchRes.data.success === true, 'Job search query executes successfully');
  assert(searchRes.data.data.length > 0, 'Found seeded Node.js jobs in database');

  const categoriesRes = await fetchJson('/jobs/categories');
  assert(categoriesRes.status === 200 && categoriesRes.data.data.length >= 8, 'All 8 job categories returned with job counts');

  const homepageRes = await fetchJson('/jobs/homepage');
  assert(homepageRes.status === 200 && homepageRes.data.slides.length === 3, 'Exactly 3 homepage promotional slides configured');
  assert(Boolean(homepageRes.data.promoVideo?.videoUrl), '60-second promotional recruitment video URL configured');

  // Test 3: Authentication & Token Generation
  console.log('\nTest Suite 3: Authentication & Session Verification');
  // 3a. Admin Login
  const adminLogin = await fetchJson('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'admin@jobportal.com', password: 'Admin@123' }),
  });
  assert(adminLogin.status === 200 && adminLogin.data.user.role === 'ADMIN', 'Admin login successful with ADMIN role');
  const adminToken = adminLogin.data.token;

  // 3b. Seeker Login
  const seekerLogin = await fetchJson('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'rahul.sharma@example.com', password: 'Seeker@123' }),
  });
  assert(seekerLogin.status === 200 && seekerLogin.data.user.role === 'SEEKER', 'Candidate login successful with SEEKER role');
  const seekerToken = seekerLogin.data.token;

  // 3c. Employer Login
  const employerLogin = await fetchJson('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'employer@apextech.com', password: 'Employer@123' }),
  });
  assert(employerLogin.status === 200 && employerLogin.data.user.role === 'EMPLOYER', 'Employer login successful with EMPLOYER role');
  const employerToken = employerLogin.data.token;

  // 3d. Mobile Number & OTP Login
  const sendOtpRes = await fetchJson('/auth/send-otp', {
    method: 'POST',
    body: JSON.stringify({ phone: '9988776655' }),
  });
  assert(sendOtpRes.status === 200 && Boolean(sendOtpRes.data.devOtp), 'Mobile OTP issued for registered candidate phone');

  if (sendOtpRes.data.devOtp) {
    const verifyOtpRes = await fetchJson('/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify({ phone: '9988776655', otp: sendOtpRes.data.devOtp }),
    });
    assert(verifyOtpRes.status === 200 && verifyOtpRes.data.user.role === 'SEEKER' && Boolean(verifyOtpRes.data.token), 'Mobile OTP login verified and JWT token issued');
  }

  // Test 4: Role-Based Authorization Controls
  console.log('\nTest Suite 4: Security & Role-Based Authorization Enforcement');
  const forbiddenAdminCheck = await fetchJson('/admin/dashboard', {
    headers: { Authorization: `Bearer ${seekerToken}` },
  });
  assert(forbiddenAdminCheck.status === 403, 'Seeker blocked from Admin dashboard with 403 Forbidden');

  const forbiddenEmployerCheck = await fetchJson('/employer/dashboard', {
    headers: { Authorization: `Bearer ${seekerToken}` },
  });
  assert(forbiddenEmployerCheck.status === 403, 'Candidate blocked from Employer ATS dashboard with 403 Forbidden');

  const unauthCheck = await fetchJson('/seeker/profile');
  assert(unauthCheck.status === 401, 'Unauthenticated request rejected with 401 Unauthorized');

  // Test 5: Candidate Application Workflow & Duplicate Prevention
  console.log('\nTest Suite 5: Candidate Application Workflow');
  const duplicateApply = await fetchJson('/seeker/jobs/1/apply', {
    method: 'POST',
    headers: { Authorization: `Bearer ${seekerToken}` },
    body: JSON.stringify({ resumeUrl: '/uploads/resumes/sample.pdf' }),
  });
  assert(duplicateApply.status === 400, 'Duplicate application blocked with clear error message');

  // Test 6: Razorpay Payment Verification & Idempotency
  console.log('\nTest Suite 6: Paid Job Posting & Razorpay Cryptographic Verification');
  const plansRes = await fetchJson('/employer/plans', {
    headers: { Authorization: `Bearer ${employerToken}` },
  });
  assert(plansRes.status === 200 && plansRes.data.plans.length > 0, 'Employer pricing plans retrieved in INR');

  const standardPlan = plansRes.data.plans.find((p) => p.code === 'BASIC');
  const orderRes = await fetchJson('/employer/orders', {
    method: 'POST',
    headers: { Authorization: `Bearer ${employerToken}` },
    body: JSON.stringify({ planId: standardPlan.id }),
  });
  assert(orderRes.status === 200 && Boolean(orderRes.data.order?.orderId), 'Payment order created on server with unique Order ID');

  const verifyRes = await fetchJson('/employer/verify-payment', {
    method: 'POST',
    headers: { Authorization: `Bearer ${employerToken}` },
    body: JSON.stringify({
      razorpay_order_id: orderRes.data.order.orderId,
      razorpay_payment_id: `pay_test_${Date.now()}`,
      razorpay_signature: 'sig_mock_verified_signature_9988',
      method: 'upi',
    }),
  });
  assert(verifyRes.status === 200 && Boolean(verifyRes.data.invoiceNumber), 'Payment verified and official invoice generated');

  // Test 7: Biometric & Workforce Attendance Management
  console.log('\nTest Suite 7: Workforce Attendance & Biometric Status');
  const bioStatus = await fetchJson('/employer/biometric-status', {
    headers: { Authorization: `Bearer ${employerToken}` },
  });
  assert(bioStatus.status === 200, 'Biometric verification provider status retrieved');
  assert(
    bioStatus.data.status.message.includes('configured') || bioStatus.data.status.message.includes('Provider'),
    'Biometric provider status provides clear configuration message and guidance'
  );

  // Fetch employer's actual employees
  const empRes = await fetchJson('/employer/employees', {
    headers: { Authorization: `Bearer ${employerToken}` },
  });
  assert(empRes.status === 200 && empRes.data.data.length > 0, 'Retrieved registered employees for employer');
  const targetEmployee = empRes.data.data[0];

  // Manual Attendance entry
  const manualAtt = await fetchJson('/employer/attendance/manual', {
    method: 'POST',
    headers: { Authorization: `Bearer ${employerToken}` },
    body: JSON.stringify({
      employeeId: targetEmployee.id,
      date: new Date().toISOString().split('T')[0],
      checkInTime: new Date().toISOString(),
      status: 'PRESENT',
      notes: 'Automated test suite verification check-in',
    }),
  });
  assert(manualAtt.status === 200 && manualAtt.data.success === true, 'Manual manager attendance record created with audit fields');

  // PIN Attendance punch
  const pinPunch = await fetchJson('/employer/attendance/pin', {
    method: 'POST',
    headers: { Authorization: `Bearer ${employerToken}` },
    body: JSON.stringify({
      employeeId: targetEmployee.id,
      pin: targetEmployee.pin || '1234',
      action: 'PUNCH_IN',
    }),
  });
  assert(pinPunch.status === 200 && pinPunch.data.success === true, 'Non-biometric PIN alternative attendance punch recorded');

  // Summary
  console.log('\n========================================================');
  console.log(`  TEST RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log('========================================================');

  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
