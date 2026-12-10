import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Navbar from '../../components/common/Navbar';
import Footer from '../../components/common/Footer';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { normalizeIndianMobile } from '../../services/firebaseApi';

const RESEND_COOLDOWN_SECONDS = 60;

const Login = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const redirect = searchParams.get('redirect');
  const modeParam = String(searchParams.get('mode') || '').trim().toLowerCase();

  const [loginTab, setLoginTab] = useState(() => (modeParam === 'admin' ? 'ADMIN' : 'MEMBER')); // 'MEMBER' | 'ADMIN'
  const [loginMethod, setLoginMethod] = useState('MOBILE'); // 'MOBILE' | 'EMAIL'

  // Standard login fields
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Email OTP fallback for unverified Seeker / Poster logins
  const [otpRequired, setOtpRequired] = useState(false);
  const [pendingEmail, setPendingEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');

  // Forgot Password via Mobile OTP flow: null | 'FORGOT_MOBILE' | 'FORGOT_OTP' | 'FORGOT_NEW_PASSWORD'
  const [forgotStep, setForgotStep] = useState(null);
  const [forgotMobile, setForgotMobile] = useState('');
  const [forgotOtp, setForgotOtp] = useState('');
  const [forgotOtpError, setForgotOtpError] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  const [cooldown, setCooldown] = useState(0);
  const [statusBanner, setStatusBanner] = useState(null);
  const [resending, setResending] = useState(false);
  const [loading, setLoading] = useState(false);

  const {
    login,
    loginWithMobile,
    sendOtp,
    verifyOtp,
    completeOtpLogin,
    sendForgotPasswordOtp,
    verifyForgotPasswordOtp,
    resetPasswordWithToken,
  } = useAuth();
  const { success, error, info } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    setLoginTab(modeParam === 'admin' ? 'ADMIN' : 'MEMBER');
    setOtpRequired(false);
    setForgotStep(null);
    setStatusBanner(null);
  }, [modeParam]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const handleLogoToggleAdmin = () => {
    if (loading || otpRequired || forgotStep) return;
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

  const normalizedLoginMobile = normalizeIndianMobile(mobile);
  const normalizedForgotMobile = normalizeIndianMobile(forgotMobile);

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setStatusBanner(null);

    const useMobile = loginTab === 'MEMBER' && loginMethod === 'MOBILE';
    if (useMobile) {
      if (!normalizedLoginMobile) {
        error('Please enter a valid 10-digit Indian mobile number.');
        return;
      }
      if (!password) {
        error('Please enter your password.');
        return;
      }
    } else if (!email.trim() || !password) {
      error('Please enter your email address and password.');
      return;
    }

    setLoading(true);
    try {
      const user = useMobile
        ? await loginWithMobile(normalizedLoginMobile, password, loginTab)
        : await login(email.trim(), password, loginTab);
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
            text: `Your account is unverified. We sent a 6-digit verification code to ${targetEmail} (valid for 5 minutes).`,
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

      const msg = err.data?.message || err.message || 'Invalid credentials.';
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
      error('Wrong OTP! Please enter a valid 6-digit OTP code.');
      return;
    }

    setLoading(true);
    setStatusBanner(null);
    try {
      await verifyOtp(otpCode.trim());
      const user = await completeOtpLogin();
      success(`Verified! Welcome back, ${user.fullName}.`);
      navigateAfterLogin(user);
    } catch (err) {
      const msg = err.data?.message || err.message || 'Wrong OTP! Verification failed.';
      setStatusBanner({ type: 'danger', text: msg });
      error(msg);
    } finally {
      setLoading(false);
    }
  };

  const openForgotPassword = () => {
    setStatusBanner(null);
    setForgotOtp('');
    setForgotOtpError('');
    setResetToken('');
    setNewPassword('');
    setConfirmNewPassword('');
    setForgotMobile(normalizedLoginMobile || mobile || '');
    setForgotStep('FORGOT_MOBILE');
  };

  const handleSendForgotOtp = async (e) => {
    if (e) e.preventDefault();
    setStatusBanner(null);
    setForgotOtpError('');
    if (!normalizedForgotMobile) {
      const msg = 'Please enter a valid 10-digit Indian mobile number.';
      setStatusBanner({ type: 'danger', text: msg });
      error(msg);
      return;
    }

    setLoading(true);
    try {
      const res = await sendForgotPasswordOtp(normalizedForgotMobile);
      setForgotStep('FORGOT_OTP');
      setForgotOtp('');
      setCooldown(res.resendAfterSeconds || RESEND_COOLDOWN_SECONDS);
      setStatusBanner({
        type: 'info',
        text: `We sent a 6-digit password reset OTP to +91 ${normalizedForgotMobile}. Valid for 5 minutes.`,
      });
      info(`Password reset OTP sent to +91 ${normalizedForgotMobile}.`);
    } catch (err) {
      const msg = err.data?.message || err.message || 'Failed to send reset OTP.';
      if (err.data?.code === 'RESEND_COOLDOWN' && err.data?.retryAfterSeconds) {
        setForgotStep('FORGOT_OTP');
        setCooldown(err.data.retryAfterSeconds);
        setStatusBanner({ type: 'warning', text: msg });
        return;
      }
      setStatusBanner({ type: 'danger', text: msg });
      error(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleResendForgotOtp = async () => {
    if (cooldown > 0 || resending || !normalizedForgotMobile) return;
    setResending(true);
    setStatusBanner(null);
    setForgotOtpError('');
    try {
      const res = await sendForgotPasswordOtp(normalizedForgotMobile);
      setForgotOtp('');
      setCooldown(res.resendAfterSeconds || RESEND_COOLDOWN_SECONDS);
      setStatusBanner({
        type: 'info',
        text: `A new 6-digit reset OTP has been sent to +91 ${normalizedForgotMobile}. Valid for 5 minutes.`,
      });
      info('New reset OTP sent.');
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

  const handleVerifyForgotOtp = async (e) => {
    e.preventDefault();
    setForgotOtpError('');
    setStatusBanner(null);
    if (!/^\d{6}$/.test(forgotOtp.trim())) {
      const msg = 'Wrong OTP! Please enter the valid 6-digit OTP sent to your mobile number.';
      setForgotOtpError(msg);
      setStatusBanner({ type: 'danger', text: msg });
      error(msg);
      return;
    }

    setLoading(true);
    try {
      const res = await verifyForgotPasswordOtp(normalizedForgotMobile, forgotOtp.trim());
      setResetToken(res.resetToken);
      setNewPassword('');
      setConfirmNewPassword('');
      setForgotStep('FORGOT_NEW_PASSWORD');
      setStatusBanner({
        type: 'success',
        text: 'OTP verified! Now enter your new password below.',
      });
      success('OTP verified! Enter your new password.');
    } catch (err) {
      const rawMsg = err.data?.message || err.message || 'Wrong OTP! Please try again.';
      const displayMsg =
        err.data?.code === 'OTP_INVALID' && !rawMsg.toLowerCase().includes('wrong otp')
          ? `Wrong OTP! ${rawMsg}`
          : rawMsg;
      setForgotOtpError(displayMsg);
      setStatusBanner({ type: 'danger', text: displayMsg });
      error(displayMsg);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveNewPassword = async (e) => {
    e.preventDefault();
    setStatusBanner(null);

    if (newPassword.length < 6) {
      const msg = 'New password must be at least 6 characters long.';
      setStatusBanner({ type: 'danger', text: msg });
      error(msg);
      return;
    }
    if (newPassword !== confirmNewPassword) {
      const msg = 'New Password and Confirm Password do not match.';
      setStatusBanner({ type: 'danger', text: msg });
      error(msg);
      return;
    }

    setLoading(true);
    try {
      await resetPasswordWithToken({
        mobile: normalizedForgotMobile,
        resetToken,
        newPassword,
      });

      const user = await loginWithMobile(normalizedForgotMobile, newPassword, 'MEMBER');
      success(`Password updated! Welcome back, ${user.fullName}.`);
      navigateAfterLogin(user);
    } catch (err) {
      const msg = err.data?.message || err.message || 'Failed to update password.';
      setStatusBanner({ type: 'danger', text: msg });
      error(msg);
    } finally {
      setLoading(false);
    }
  };

  const resetToSignIn = () => {
    setForgotStep(null);
    setOtpRequired(false);
    setForgotOtp('');
    setForgotOtpError('');
    setResetToken('');
    setNewPassword('');
    setConfirmNewPassword('');
    setStatusBanner(null);
  };

  const getHeaderTitle = () => {
    if (forgotStep === 'FORGOT_MOBILE') return 'Forgot Password';
    if (forgotStep === 'FORGOT_OTP') return 'Verify Mobile OTP';
    if (forgotStep === 'FORGOT_NEW_PASSWORD') return 'Set New Password';
    if (otpRequired) return 'Verify Your Email';
    if (loginTab === 'ADMIN') return 'Admin Panel';
    return 'Welcome Back';
  };

  const getHeaderSubtitle = () => {
    if (forgotStep === 'FORGOT_MOBILE') {
      return 'Enter your registered mobile number to receive a 6-digit reset OTP';
    }
    if (forgotStep === 'FORGOT_OTP') {
      return `Enter the 6-digit SMS OTP sent to +91 ${normalizedForgotMobile}`;
    }
    if (forgotStep === 'FORGOT_NEW_PASSWORD') {
      return `Create a new password for +91 ${normalizedForgotMobile}`;
    }
    if (otpRequired) {
      return `Enter the 6-digit code sent to ${pendingEmail}`;
    }
    if (loginTab === 'ADMIN') {
      return 'Admin Panel sign in with configured Admin Email & Password';
    }
    return loginMethod === 'MOBILE'
      ? 'Sign in with your Mobile Number & Password'
      : 'Sign in with your verified Email Address & Password';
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
              <h4 className="fw-bold mb-1">{getHeaderTitle()}</h4>
              <p className="text-muted small mb-0">{getHeaderSubtitle()}</p>
            </div>

            {forgotStep === 'FORGOT_MOBILE' ? (
              <form onSubmit={handleSendForgotOtp}>
                <div className="mb-4">
                  <label className="form-label small fw-semibold">Registered Mobile Number *</label>
                  <div className="input-group">
                    <span className="input-group-text bg-light border-end-0 text-muted fw-semibold">
                      +91
                    </span>
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      className="form-control border-start-0"
                      placeholder="10-digit mobile number"
                      value={forgotMobile}
                      onChange={(e) => {
                        setForgotMobile(e.target.value.replace(/\D/g, '').slice(0, 10));
                        setStatusBanner(null);
                      }}
                      required
                      autoFocus
                    />
                  </div>
                </div>

                {statusBanner && (
                  <div className={`alert alert-${statusBanner.type} py-2 px-3 small border-0 mb-3`}>
                    {statusBanner.text}
                  </div>
                )}

                <button
                  type="submit"
                  className="btn btn-navy w-100 py-2 fw-semibold mb-2"
                  disabled={loading || !normalizedForgotMobile}
                >
                  {loading ? (
                    <>
                      <span className="spinner-border spinner-border-sm me-2"></span>Sending OTP...
                    </>
                  ) : (
                    <>
                      <i className="bi bi-phone me-2"></i>Send Reset OTP
                    </>
                  )}
                </button>

                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm w-100"
                  disabled={loading}
                  onClick={resetToSignIn}
                >
                  Back to Sign In
                </button>
              </form>
            ) : forgotStep === 'FORGOT_OTP' ? (
              <form onSubmit={handleVerifyForgotOtp}>
                <div className="mb-3">
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <label className="form-label small fw-semibold mb-0">6-Digit SMS OTP *</label>
                    <button
                      type="button"
                      className="btn btn-link btn-sm p-0 text-decoration-none"
                      disabled={cooldown > 0 || resending || loading}
                      onClick={handleResendForgotOtp}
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
                    className={`form-control form-control-lg font-monospace fw-bold text-center ${forgotOtpError ? 'is-invalid' : ''}`}
                    style={{ letterSpacing: '8px' }}
                    placeholder="000000"
                    value={forgotOtp}
                    onChange={(e) => {
                      setForgotOtp(e.target.value.replace(/\D/g, '').slice(0, 6));
                      if (forgotOtpError) setForgotOtpError('');
                    }}
                    autoFocus
                    required
                  />
                  {forgotOtpError ? (
                    <small className="text-danger fw-semibold d-block mt-1">
                      <i className="bi bi-exclamation-triangle-fill me-1"></i>
                      {forgotOtpError}
                    </small>
                  ) : (
                    <small className="text-muted d-block mt-1">
                      Valid for 5 minutes. Maximum 5 incorrect attempts allowed.
                    </small>
                  )}
                </div>

                {statusBanner && (
                  <div className={`alert alert-${statusBanner.type} py-2 px-3 small border-0 mb-3`}>
                    {statusBanner.text}
                  </div>
                )}

                <button
                  type="submit"
                  className="btn btn-navy w-100 py-2 fw-semibold mb-2"
                  disabled={loading || forgotOtp.trim().length !== 6}
                >
                  {loading ? (
                    <>
                      <span className="spinner-border spinner-border-sm me-2"></span>Verifying OTP...
                    </>
                  ) : (
                    <>
                      <i className="bi bi-shield-check me-2"></i>Verify OTP
                    </>
                  )}
                </button>

                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm w-100"
                  disabled={loading}
                  onClick={() => {
                    setForgotStep('FORGOT_MOBILE');
                    setForgotOtp('');
                    setForgotOtpError('');
                    setStatusBanner(null);
                  }}
                >
                  Change Mobile Number
                </button>
              </form>
            ) : forgotStep === 'FORGOT_NEW_PASSWORD' ? (
              <form onSubmit={handleSaveNewPassword}>
                <div className="mb-3">
                  <label className="form-label small fw-semibold">New Password *</label>
                  <div className="input-group">
                    <span className="input-group-text bg-light border-end-0 text-muted">
                      <i className="bi bi-lock"></i>
                    </span>
                    <input
                      type="password"
                      className="form-control border-start-0"
                      placeholder="Minimum 6 characters"
                      value={newPassword}
                      onChange={(e) => {
                        setNewPassword(e.target.value);
                        setStatusBanner(null);
                      }}
                      required
                      autoFocus
                    />
                  </div>
                  {newPassword.length > 0 && newPassword.length < 6 && (
                    <small className="text-danger d-block mt-1">
                      Password must be at least 6 characters.
                    </small>
                  )}
                </div>

                <div className="mb-4">
                  <label className="form-label small fw-semibold">Confirm New Password *</label>
                  <div className="input-group">
                    <span className="input-group-text bg-light border-end-0 text-muted">
                      <i className="bi bi-lock-fill"></i>
                    </span>
                    <input
                      type="password"
                      className="form-control border-start-0"
                      placeholder="Re-enter new password"
                      value={confirmNewPassword}
                      onChange={(e) => {
                        setConfirmNewPassword(e.target.value);
                        setStatusBanner(null);
                      }}
                      required
                    />
                  </div>
                  {confirmNewPassword.length > 0 && newPassword !== confirmNewPassword && (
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
                  className="btn btn-navy w-100 py-2 fw-semibold mb-2"
                  disabled={loading || newPassword.length < 6 || newPassword !== confirmNewPassword}
                >
                  {loading ? (
                    <>
                      <span className="spinner-border spinner-border-sm me-2"></span>Updating Password...
                    </>
                  ) : (
                    <>
                      <i className="bi bi-check-circle me-2"></i>Save New Password &amp; Sign In
                    </>
                  )}
                </button>

                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm w-100"
                  disabled={loading}
                  onClick={resetToSignIn}
                >
                  Cancel
                </button>
              </form>
            ) : !otpRequired ? (
              <form onSubmit={handleLoginSubmit}>
                {loginTab === 'MEMBER' && (
                  <div className="d-flex p-1 bg-light rounded-pill gap-1 mb-3">
                    <button
                      type="button"
                      disabled={loading}
                      className={`btn btn-sm rounded-pill flex-fill py-2 fw-semibold ${
                        loginMethod === 'MOBILE' ? 'btn-navy shadow-sm' : 'text-muted'
                      }`}
                      onClick={() => {
                        setLoginMethod('MOBILE');
                        setStatusBanner(null);
                      }}
                    >
                      <i className="bi bi-phone me-1"></i>Mobile Number
                    </button>
                    <button
                      type="button"
                      disabled={loading}
                      className={`btn btn-sm rounded-pill flex-fill py-2 fw-semibold ${
                        loginMethod === 'EMAIL' ? 'btn-navy shadow-sm' : 'text-muted'
                      }`}
                      onClick={() => {
                        setLoginMethod('EMAIL');
                        setStatusBanner(null);
                      }}
                    >
                      <i className="bi bi-envelope me-1"></i>Email
                    </button>
                  </div>
                )}

                {loginTab === 'MEMBER' && loginMethod === 'MOBILE' ? (
                  <div className="mb-3">
                    <label className="form-label small fw-semibold">Mobile Number</label>
                    <div className="input-group">
                      <span className="input-group-text bg-light border-end-0 text-muted fw-semibold">
                        +91
                      </span>
                      <input
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        className="form-control border-start-0"
                        placeholder="10-digit mobile number"
                        value={mobile}
                        onChange={(e) => {
                          setMobile(e.target.value.replace(/\D/g, '').slice(0, 10));
                          setStatusBanner(null);
                        }}
                        required
                        autoFocus
                      />
                    </div>
                  </div>
                ) : (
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
                )}

                <div className="mb-4">
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <label className="form-label small fw-semibold mb-0">Password</label>
                    {loginTab === 'MEMBER' && (
                      <button
                        type="button"
                        className="btn btn-link btn-sm p-0 text-decoration-none fw-semibold"
                        disabled={loading}
                        onClick={openForgotPassword}
                      >
                        Forgot Password?
                      </button>
                    )}
                  </div>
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
                  onClick={resetToSignIn}
                >
                  Back to Sign In
                </button>
              </form>
            )}

            {loginTab === 'MEMBER' && !otpRequired && !forgotStep ? (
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
              !otpRequired &&
              !forgotStep && (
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
