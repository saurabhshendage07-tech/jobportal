import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Navbar from '../../components/common/Navbar';
import Footer from '../../components/common/Footer';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

const RESEND_COOLDOWN_SECONDS = 60;

const Login = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const redirect = searchParams.get('redirect');
  const modeParam = String(searchParams.get('mode') || '').trim().toLowerCase();

  const [loginTab, setLoginTab] = useState(() => (modeParam === 'admin' ? 'ADMIN' : 'MEMBER')); // 'MEMBER' | 'ADMIN'

  useEffect(() => {
    setLoginTab(modeParam === 'admin' ? 'ADMIN' : 'MEMBER');
    setOtpRequired(false);
    setStatusBanner(null);
  }, [modeParam]);

  const handleLogoToggleAdmin = () => {
    if (loading || otpRequired) return;
    const nextTab = loginTab === 'ADMIN' ? 'MEMBER' : 'ADMIN';
    setLoginTab(nextTab);
    setStatusBanner(null);
    const nextParams = new URLSearchParams(searchParams);
    if (nextTab === 'ADMIN') {
      nextParams.set('mode', 'admin');
    } else {
      nextParams.delete('mode');
    }
    setSearchParams(nextParams, { replace: true });
  };
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Custom 6-digit Email OTP verification step for unverified Seeker / Poster logins
  const [otpRequired, setOtpRequired] = useState(false);
  const [pendingEmail, setPendingEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [statusBanner, setStatusBanner] = useState(null);
  const [resending, setResending] = useState(false);

  const [loading, setLoading] = useState(false);

  const { login, sendOtp, verifyOtp, completeOtpLogin } = useAuth();
  const { success, error, info } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const navigateAfterLogin = (user) => {
    if (redirect) {
      navigate(redirect);
    } else if (user.role === 'ADMIN') {
      navigate('/admin');
    } else if (user.role === 'EMPLOYER') {
      navigate('/employer');
    } else {
      navigate('/seeker');
    }
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setStatusBanner(null);
    if (!email.trim() || !password) {
      error('Please enter your email address and password.');
      return;
    }

    setLoading(true);
    try {
      const user = await login(email.trim(), password, loginTab);
      success(`Welcome back, ${user.fullName}!`);
      navigateAfterLogin(user);
    } catch (err) {
      if (err.data?.code === 'EMAIL_OTP_REQUIRED') {
        const targetEmail = err.data.email || email.trim().toLowerCase();
        setPendingEmail(targetEmail);
        setOtpRequired(true);
        setOtpCode('');
        try {
          const otpRes = await sendOtp();
          setCooldown(otpRes.resendAfterSeconds || RESEND_COOLDOWN_SECONDS);
          setStatusBanner({
            type: 'info',
            text: `Your email is unverified. We sent a 6-digit verification code to ${targetEmail} (valid for 5 minutes).`,
          });
          info(`6-digit OTP sent to ${targetEmail}.`);
        } catch (otpErr) {
          if (otpErr.data?.retryAfterSeconds) {
            setCooldown(otpErr.data.retryAfterSeconds);
          }
          setStatusBanner({
            type: 'warning',
            text: otpErr.data?.message || otpErr.message || 'Please enter or resend your 6-digit email OTP.',
          });
        }
        return;
      }

      const msg = err.data?.message || err.message || 'Invalid email or password.';
      setStatusBanner({ type: 'danger', text: msg });
      error(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (cooldown > 0 || resending) return;
    setResending(true);
    setStatusBanner(null);
    try {
      const res = await sendOtp();
      setCooldown(res.resendAfterSeconds || RESEND_COOLDOWN_SECONDS);
      setStatusBanner({
        type: 'info',
        text: `A new 6-digit OTP has been sent to ${pendingEmail}. Valid for 5 minutes.`,
      });
      info('New verification code sent.');
    } catch (err) {
      if (err.data?.retryAfterSeconds) {
        setCooldown(err.data.retryAfterSeconds);
      }
      const msg = err.data?.message || err.message || 'Could not resend OTP.';
      setStatusBanner({ type: 'danger', text: msg });
      error(msg);
    } finally {
      setResending(false);
    }
  };

  const handleVerifyOtpSubmit = async (e) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(otpCode.trim())) {
      error('Please enter a valid 6-digit OTP code.');
      return;
    }

    setLoading(true);
    setStatusBanner(null);
    try {
      await verifyOtp(otpCode.trim());
      const user = await completeOtpLogin();
      success(`Email verified! Welcome back, ${user.fullName}.`);
      navigateAfterLogin(user);
    } catch (err) {
      const msg = err.data?.message || err.message || 'OTP verification failed.';
      setStatusBanner({ type: 'danger', text: msg });
      error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="d-flex flex-column min-vh-100">
      <Navbar />

      <div className="container py-5 my-auto flex-grow-1 d-flex align-items-center justify-content-center">
        <div style={{ maxWidth: '470px', width: '100%' }}>
          <div className="card p-4 p-md-5 border-0 shadow-lg" style={{ borderRadius: '20px' }}>
            <div className="text-center mb-4">
              <button
                type="button"
                onClick={handleLogoToggleAdmin}
                className="mx-auto mb-2 brand-mark border-0"
                style={{ width: '48px', height: '48px', borderRadius: '14px', fontSize: '1.4rem', cursor: 'pointer' }}
                aria-label="NextHire"
              >
                N
              </button>
              <h4 className="fw-bold mb-1">
                {otpRequired ? 'Verify Your Email' : loginTab === 'ADMIN' ? 'Admin Panel' : 'Welcome Back'}
              </h4>
              <p className="text-muted small mb-0">
                {otpRequired
                  ? `Enter the 6-digit code sent to ${pendingEmail}`
                  : loginTab === 'ADMIN'
                    ? 'Admin Panel sign in with configured Admin Email & Password'
                    : 'Sign in with your verified Email Address & Password'}
              </p>
            </div>

            {!otpRequired ? (
              <form onSubmit={handleLoginSubmit}>
                <div className="mb-3">
                  <label className="form-label small fw-semibold">
                    {loginTab === 'ADMIN' ? 'Admin Email Address' : 'Email Address'}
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
                      autoFocus
                    />
                  </div>
                </div>

                <div className="mb-4">
                  <label className="form-label small fw-semibold">Password</label>
                  <div className="input-group">
                    <span className="input-group-text bg-light border-end-0 text-muted">
                      <i className="bi bi-lock"></i>
                    </span>
                    <input
                      type="password"
                      className="form-control border-start-0"
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        setStatusBanner(null);
                      }}
                      required
                    />
                  </div>
                  {loginTab === 'ADMIN' && (
                    <div className="form-text small">
                      Restricted: Admin privileges require Firestore Admin provisioning and cannot be self-assigned.
                    </div>
                  )}
                </div>

                {statusBanner && (
                  <div className={`alert alert-${statusBanner.type} py-2 px-3 small border-0 mb-3`}>
                    {statusBanner.text}
                  </div>
                )}

                <button type="submit" className="btn btn-navy w-100 py-2 fw-semibold mb-3" disabled={loading}>
                  {loading ? (
                    <>
                      <span className="spinner-border spinner-border-sm me-2"></span>Signing In...
                    </>
                  ) : loginTab === 'ADMIN' ? (
                    <>
                      <i className="bi bi-shield-check me-2"></i>Sign In to Admin Panel
                    </>
                  ) : (
                    <>
                      <i className="bi bi-box-arrow-in-right me-2"></i>Sign In
                    </>
                  )}
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtpSubmit}>
                <div className="mb-3">
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <label className="form-label small fw-semibold mb-0">6-Digit Email OTP *</label>
                    <button
                      type="button"
                      className="btn btn-link btn-sm p-0 text-decoration-none"
                      disabled={cooldown > 0 || resending || loading}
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
                  disabled={loading || otpCode.trim().length !== 6}
                >
                  {loading ? (
                    <>
                      <span className="spinner-border spinner-border-sm me-2"></span>Verifying...
                    </>
                  ) : (
                    <>
                      <i className="bi bi-shield-check me-2"></i>Verify OTP &amp; Sign In
                    </>
                  )}
                </button>

                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm w-100 mb-3"
                  disabled={loading}
                  onClick={() => {
                    setOtpRequired(false);
                    setOtpCode('');
                    setStatusBanner(null);
                  }}
                >
                  Back to Sign In
                </button>
              </form>
            )}

            {loginTab === 'MEMBER' && !otpRequired ? (
              <div className="text-center mt-3 text-muted small">
                Don&apos;t have an account?{' '}
                <div className="d-flex justify-content-center gap-2 flex-wrap mt-1">
                  <Link to="/register?role=SEEKER" className="fw-bold text-primary">
                    Create Seeker Account
                  </Link>
                  <span className="text-muted">|</span>
                  <Link to="/register?role=EMPLOYER" className="fw-bold text-primary">
                    Create Poster Account
                  </Link>
                </div>
              </div>
            ) : (
              loginTab === 'ADMIN' &&
              !otpRequired && (
                <div className="text-center mt-3 small">
                  <button
                    type="button"
                    className="btn btn-link btn-sm text-decoration-none p-0"
                    onClick={handleLogoToggleAdmin}
                    disabled={loading}
                  >
                    &larr; Back to Seeker / Poster Sign In
                  </button>
                </div>
              )
            )}
          </div>
        </div>
      </div>

      <Footer />
    </div>
  );
};

export default Login;
