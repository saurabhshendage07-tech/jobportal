import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Navbar from '../../components/common/Navbar';
import Footer from '../../components/common/Footer';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { isValidEmail } from '../../services/firebaseApi';

const ROLE_OPTIONS = [
  { value: 'SEEKER', label: 'Seeker', icon: 'bi-person' },
  { value: 'EMPLOYER', label: 'Job Poster', icon: 'bi-building' },
];

const RESEND_COOLDOWN_SECONDS = 60;

const resolveRoleFromParams = (params) => {
  const raw = String(params.get('role') || params.get('type') || '').trim().toUpperCase();
  if (raw === 'EMPLOYER' || raw === 'POSTER') return 'EMPLOYER';
  return 'SEEKER';
};

const Register = () => {
  const [searchParams] = useSearchParams();
  const [role, setRole] = useState(() => resolveRoleFromParams(searchParams));
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [industry, setIndustry] = useState('Technology & Engineering');
  const [companySize, setCompanySize] = useState('11-50 employees');

  // Step state: 'DETAILS' | 'OTP'
  const [step, setStep] = useState('DETAILS');
  const [otpCode, setOtpCode] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [statusBanner, setStatusBanner] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);

  const { beginRegistration, sendOtp, verifyOtp, register } = useAuth();
  const { success, error, info } = useToast();
  const navigate = useNavigate();
  const rawRedirect = searchParams.get('redirect');
  const safeRedirect = rawRedirect && rawRedirect.startsWith('/') ? rawRedirect : null;

  useEffect(() => {
    const paramRole = searchParams.get('role') || searchParams.get('type');
    if (paramRole && step === 'DETAILS') {
      setRole(resolveRoleFromParams(searchParams));
    }
  }, [searchParams, step]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const cleanEmail = email.trim().toLowerCase();
  const emailValid = isValidEmail(cleanEmail);
  const passwordValid = password.length >= 6;
  const passwordsMatch = password.length > 0 && password === confirmPassword;

  const detailsValid =
    Boolean(fullName.trim()) &&
    emailValid &&
    passwordValid &&
    passwordsMatch &&
    (role !== 'EMPLOYER' || Boolean(companyName.trim()));

  const handleStartRegistration = async (e) => {
    e.preventDefault();
    setStatusBanner(null);

    if (!fullName.trim()) {
      error('Please enter your full name.');
      return;
    }
    if (role === 'EMPLOYER' && !companyName.trim()) {
      error('Please enter your company name.');
      return;
    }
    if (!emailValid) {
      error('Please enter a valid email address.');
      return;
    }
    if (!passwordValid) {
      error('Password must be at least 6 characters long.');
      return;
    }
    if (!passwordsMatch) {
      error('Password and Confirm Password do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await beginRegistration({
        role,
        fullName: fullName.trim(),
        email: cleanEmail,
        password,
        companyName: role === 'EMPLOYER' ? companyName.trim() : undefined,
      });

      if (res.alreadyVerified) {
        const user = await register({
          role,
          fullName: fullName.trim(),
          email: cleanEmail,
          companyName: role === 'EMPLOYER' ? companyName.trim() : undefined,
          industry: role === 'EMPLOYER' ? industry : undefined,
          companySize: role === 'EMPLOYER' ? companySize : undefined,
        });
        success(`Welcome to NextHire, ${user.fullName}!`);
        navigate(safeRedirect || (user.role === 'EMPLOYER' ? '/employer' : '/seeker'));
        return;
      }

      setStep('OTP');
      setOtpCode('');
      setCooldown(res.resendAfterSeconds || RESEND_COOLDOWN_SECONDS);
      setStatusBanner({
        type: 'info',
        text: `We sent a 6-digit verification code to ${cleanEmail}. It expires in 5 minutes.`,
      });
      info(`6-digit OTP sent to ${cleanEmail}.`);
    } catch (err) {
      const msg = err.data?.message || err.message || 'Could not start registration.';
      if (err.data?.code === 'RESEND_COOLDOWN' && err.data?.retryAfterSeconds) {
        setStep('OTP');
        setCooldown(err.data.retryAfterSeconds);
        setStatusBanner({ type: 'warning', text: msg });
        return;
      }
      setStatusBanner({ type: 'danger', text: msg });
      error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    if (cooldown > 0 || resending) return;
    setResending(true);
    setStatusBanner(null);
    try {
      const res = await sendOtp();
      if (res.alreadyVerified) {
        setStatusBanner({ type: 'success', text: 'Email is already verified. Completing registration...' });
        return;
      }
      setCooldown(res.resendAfterSeconds || RESEND_COOLDOWN_SECONDS);
      setStatusBanner({
        type: 'info',
        text: `A new 6-digit verification code has been sent to ${cleanEmail}. Valid for 5 minutes.`,
      });
      info('New verification code sent.');
    } catch (err) {
      const msg = err.data?.message || err.message || 'Failed to resend OTP.';
      if (err.data?.retryAfterSeconds) {
        setCooldown(err.data.retryAfterSeconds);
      }
      setStatusBanner({ type: 'danger', text: msg });
      error(msg);
    } finally {
      setResending(false);
    }
  };

  const handleVerifyOtpAndComplete = async (e) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(otpCode.trim())) {
      error('Please enter the 6-digit OTP sent to your email.');
      return;
    }

    setSubmitting(true);
    setStatusBanner(null);
    try {
      await verifyOtp(otpCode.trim());
      const user = await register({
        role,
        fullName: fullName.trim(),
        email: cleanEmail,
        companyName: role === 'EMPLOYER' ? companyName.trim() : undefined,
        industry: role === 'EMPLOYER' ? industry : undefined,
        companySize: role === 'EMPLOYER' ? companySize : undefined,
      });

      success(`Email verified! Welcome to NextHire, ${user.fullName}.`);
      navigate(safeRedirect || (user.role === 'EMPLOYER' ? '/employer' : '/seeker'));
    } catch (err) {
      const msg = err.data?.message || err.message || 'OTP verification failed.';
      setStatusBanner({ type: 'danger', text: msg });
      error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="d-flex flex-column min-vh-100">
      <Navbar />

      <div className="container py-5 my-auto flex-grow-1 d-flex align-items-center justify-content-center">
        <div style={{ maxWidth: '540px', width: '100%' }}>
          <div className="card p-4 p-md-5 border-0 shadow-lg" style={{ borderRadius: '20px' }}>
            <div className="text-center mb-4">
              <div
                className="mx-auto mb-2 brand-mark"
                style={{ width: '48px', height: '48px', borderRadius: '14px', fontSize: '1.4rem' }}
              >
                N
              </div>
              <h4 className="fw-bold mb-1">
                {step === 'OTP' ? 'Verify Your Email' : 'Create Your Account'}
              </h4>
              <p className="text-muted small mb-3">
                {step === 'OTP'
                  ? `Enter the 6-digit verification code sent to ${cleanEmail}`
                  : 'Register using your Email & Password with 6-digit Email OTP verification'}
              </p>

              {step === 'DETAILS' && (
                <div className="text-start">
                  <label className="form-label small fw-semibold text-muted mb-1">Register as</label>
                  <div className="d-flex p-1 bg-light rounded-pill gap-1">
                    {ROLE_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        disabled={submitting}
                        className={`btn btn-sm rounded-pill flex-fill py-2 fw-semibold ${
                          role === opt.value ? 'btn-navy shadow-sm' : 'text-muted'
                        }`}
                        onClick={() => setRole(opt.value)}
                      >
                        <i className={`bi ${opt.icon} me-1`}></i>
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {step === 'DETAILS' ? (
              <form onSubmit={handleStartRegistration} noValidate>
                <div className="mb-3">
                  <label className="form-label small fw-semibold">
                    {role === 'EMPLOYER' ? 'Hiring Contact Full Name *' : 'Full Name *'}
                  </label>
                  <div className="input-group">
                    <span className="input-group-text bg-light border-end-0 text-muted">
                      <i className="bi bi-person"></i>
                    </span>
                    <input
                      type="text"
                      className="form-control border-start-0"
                      placeholder="e.g. Amar Patil"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      required
                      autoFocus
                    />
                  </div>
                </div>

                {role === 'EMPLOYER' && (
                  <>
                    <div className="mb-3">
                      <label className="form-label small fw-semibold">Company Name *</label>
                      <div className="input-group">
                        <span className="input-group-text bg-light border-end-0 text-muted">
                          <i className="bi bi-building"></i>
                        </span>
                        <input
                          type="text"
                          className="form-control border-start-0"
                          placeholder="e.g. Apex Global Technologies"
                          value={companyName}
                          onChange={(e) => setCompanyName(e.target.value)}
                          required
                        />
                      </div>
                    </div>

                    <div className="row g-2 mb-3">
                      <div className="col-md-6">
                        <label className="form-label small fw-semibold">Industry</label>
                        <select
                          className="form-select form-select-sm"
                          value={industry}
                          onChange={(e) => setIndustry(e.target.value)}
                        >
                          <option value="Technology & Engineering">Technology &amp; Software</option>
                          <option value="Healthcare & Life Sciences">Healthcare &amp; Pharma</option>
                          <option value="Banking & Financial Services">Banking &amp; FinTech</option>
                          <option value="Design & Creative">Design &amp; Creative</option>
                          <option value="Operations & Logistics">Logistics &amp; Supply Chain</option>
                        </select>
                      </div>
                      <div className="col-md-6">
                        <label className="form-label small fw-semibold">Company Size</label>
                        <select
                          className="form-select form-select-sm"
                          value={companySize}
                          onChange={(e) => setCompanySize(e.target.value)}
                        >
                          <option value="1-10 employees">1-10 employees</option>
                          <option value="11-50 employees">11-50 employees</option>
                          <option value="51-200 employees">51-200 employees</option>
                          <option value="200-500 employees">200-500 employees</option>
                          <option value="500+ employees">500+ employees</option>
                        </select>
                      </div>
                    </div>
                  </>
                )}

                <div className="mb-3">
                  <label className="form-label small fw-semibold">
                    {role === 'EMPLOYER' ? 'Official Business Email *' : 'Email Address *'}
                  </label>
                  <div className="input-group">
                    <span className="input-group-text bg-light border-end-0 text-muted">
                      <i className="bi bi-envelope"></i>
                    </span>
                    <input
                      type="email"
                      className="form-control border-start-0"
                      placeholder="name@example.com"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setStatusBanner(null);
                      }}
                      required
                    />
                  </div>
                  {!emailValid && email.length > 0 && (
                    <small className="text-danger d-block mt-1">Please enter a valid email address.</small>
                  )}
                </div>

                <div className="mb-3">
                  <label className="form-label small fw-semibold">Password *</label>
                  <div className="input-group">
                    <span className="input-group-text bg-light border-end-0 text-muted">
                      <i className="bi bi-lock"></i>
                    </span>
                    <input
                      type="password"
                      className="form-control border-start-0"
                      placeholder="Minimum 6 characters"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                  </div>
                  {!passwordValid && password.length > 0 && (
                    <small className="text-danger d-block mt-1">
                      Password must be at least 6 characters.
                    </small>
                  )}
                </div>

                <div className="mb-3">
                  <label className="form-label small fw-semibold">Confirm Password *</label>
                  <div className="input-group">
                    <span className="input-group-text bg-light border-end-0 text-muted">
                      <i className="bi bi-lock-fill"></i>
                    </span>
                    <input
                      type="password"
                      className="form-control border-start-0"
                      placeholder="Re-enter your password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      required
                    />
                  </div>
                  {confirmPassword.length > 0 && !passwordsMatch && (
                    <small className="text-danger d-block mt-1">Passwords do not match.</small>
                  )}
                </div>

                {statusBanner && (
                  <div className={`alert alert-${statusBanner.type} py-2 px-3 small border-0 mb-3`}>
                    {statusBanner.text}
                  </div>
                )}

                <button
                  type="submit"
                  className="btn btn-navy w-100 py-2 fw-semibold mb-3"
                  disabled={!detailsValid || submitting}
                >
                  {submitting ? (
                    <>
                      <span className="spinner-border spinner-border-sm me-2"></span>Sending Verification Code...
                    </>
                  ) : (
                    <>
                      <i className="bi bi-envelope-check me-2"></i>
                      {role === 'EMPLOYER' ? 'Continue as Job Poster & Send OTP' : 'Continue & Send Email OTP'}
                    </>
                  )}
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtpAndComplete} noValidate>
                <div className="mb-3">
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <label className="form-label small fw-semibold mb-0">6-Digit Email Verification Code *</label>
                    <button
                      type="button"
                      className="btn btn-link btn-sm p-0 text-decoration-none"
                      disabled={cooldown > 0 || resending || submitting}
                      onClick={handleResendOtp}
                    >
                      {resending
                        ? 'Sending...'
                        : cooldown > 0
                          ? `Resend OTP in ${cooldown}s`
                          : 'Resend OTP'}
                    </button>
                  </div>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    className="form-control form-control-lg font-monospace fw-bold text-center"
                    style={{ letterSpacing: '8px' }}
                    placeholder="000000"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    autoFocus
                    required
                  />
                  <small className="text-muted d-block mt-1">
                    Valid for 5 minutes. Maximum 5 incorrect attempts allowed.
                  </small>
                </div>

                {statusBanner && (
                  <div className={`alert alert-${statusBanner.type} py-2 px-3 small border-0 mb-3`}>
                    {statusBanner.text}
                  </div>
                )}

                <button
                  type="submit"
                  className="btn btn-navy w-100 py-2 fw-semibold mb-2"
                  disabled={submitting || otpCode.trim().length !== 6}
                >
                  {submitting ? (
                    <>
                      <span className="spinner-border spinner-border-sm me-2"></span>Verifying Code...
                    </>
                  ) : (
                    <>
                      <i className="bi bi-shield-check me-2"></i>Verify OTP &amp; Create Account
                    </>
                  )}
                </button>

                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm w-100 mb-3"
                  disabled={submitting}
                  onClick={() => {
                    setStep('DETAILS');
                    setOtpCode('');
                    setStatusBanner(null);
                  }}
                >
                  Edit Registration Details
                </button>
              </form>
            )}

            <div className="text-center text-muted small">
              Already have an account?{' '}
              <Link
                to={safeRedirect ? `/login?redirect=${encodeURIComponent(safeRedirect)}` : '/login'}
                className="fw-bold text-primary"
              >
                Sign In
              </Link>
            </div>
          </div>
        </div>
      </div>

      <Footer />
    </div>
  );
};

export default Register;
