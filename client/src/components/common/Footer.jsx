import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useToast } from '../../context/ToastContext';

const Footer = () => {
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const { success, warning } = useToast();

  useEffect(() => {
    const onScroll = () => setShowScrollTop(window.scrollY > 320);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleSubscribe = (e) => {
    e.preventDefault();
    if (!email) {
      warning('Please enter a valid email address.');
      return;
    }
    if (!consent) {
      warning('Please agree to receive career insights & newsletters.');
      return;
    }
    success('Thank you for subscribing! Weekly career digest will be sent to your inbox.');
    setEmail('');
    setConsent(false);
  };

  return (
    <footer className="pt-5 pb-4 mt-auto" style={{ backgroundColor: 'var(--bg-card)', borderTop: '1px solid var(--border-color)' }}>
      <div className="container">
        <div className="row g-4 mb-5">
          {/* Brand Info */}
          <div className="col-lg-4 col-md-6">
            <div className="d-flex align-items-center gap-2 mb-3">
              <div
                className="brand-mark"
                style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '10px',
                  fontSize: '1.2rem',
                }}
              >
                N
              </div>
              <span className="fs-4 fw-bold nav-brand-text">
                NextHire
              </span>
            </div>
            <p className="text-muted pe-lg-4" style={{ fontSize: '0.95rem', lineHeight: '1.6' }}>
              NextHire is an enterprise recruitment and talent management platform empowering candidates to build meaningful careers and enterprises to scale high-performing teams with verified credentials.
            </p>
            <div className="d-flex gap-3 text-muted fs-5 mt-3">
              <a href="https://linkedin.com" target="_blank" rel="noreferrer" className="text-muted"><i className="bi bi-linkedin"></i></a>
              <a href="https://twitter.com" target="_blank" rel="noreferrer" className="text-muted"><i className="bi bi-twitter-x"></i></a>
              <a href="https://facebook.com" target="_blank" rel="noreferrer" className="text-muted"><i className="bi bi-facebook"></i></a>
              <a href="https://github.com" target="_blank" rel="noreferrer" className="text-muted"><i className="bi bi-github"></i></a>
            </div>
          </div>

          {/* Quick Links For Job Seekers */}
          <div className="col-lg-2 col-md-3 col-6">
            <h6 className="fw-bold mb-3 text-uppercase" style={{ letterSpacing: '0.5px' }}>For Candidates</h6>
            <ul className="list-unstyled d-flex flex-column gap-2" style={{ fontSize: '0.9rem' }}>
              <li><Link to="/jobs" className="text-muted">Explore Jobs</Link></li>
              <li><Link to="/seeker/profile" className="text-muted">Candidate Profile</Link></li>
              <li><Link to="/seeker/applications" className="text-muted">Track Applications</Link></li>
              <li><Link to="/seeker/saved-jobs" className="text-muted">Saved Bookmarks</Link></li>
              <li><Link to="/companies" className="text-muted">Verified Companies</Link></li>
            </ul>
          </div>

          {/* Quick Links For Employers */}
          <div className="col-lg-2 col-md-3 col-6">
            <h6 className="fw-bold mb-3 text-uppercase" style={{ letterSpacing: '0.5px' }}>For Employers</h6>
            <ul className="list-unstyled d-flex flex-column gap-2" style={{ fontSize: '0.9rem' }}>
              <li><Link to="/employer/post-job" className="text-muted">Post a Vacancy</Link></li>
              <li><Link to="/employer/employees" className="text-muted">Staff Directory</Link></li>
              <li><Link to="/employer/applicants" className="text-muted">Applicant Tracking</Link></li>
              <li><Link to="/employer/attendance" className="text-muted">Workforce Attendance</Link></li>
              <li><Link to="/companies" className="text-muted">Verified Badges</Link></li>
            </ul>
          </div>

          {/* Newsletter Subscription */}
          <div className="col-lg-4 col-md-12">
            <h6 className="fw-bold mb-3 text-uppercase" style={{ letterSpacing: '0.5px' }}>Stay Informed</h6>
            <p className="text-muted" style={{ fontSize: '0.9rem' }}>
              Receive weekly updates on top industry hiring trends, newly posted opportunities, and recruitment insights.
            </p>
            <form onSubmit={handleSubscribe}>
              <div className="input-group mb-2">
                <input
                  type="email"
                  className="form-control"
                  placeholder="Enter work or personal email..."
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  style={{ borderRadius: '8px 0 0 8px' }}
                />
                <button className="btn btn-navy" type="submit" style={{ borderRadius: '0 8px 8px 0' }}>
                  Subscribe
                </button>
              </div>
              <div className="form-check mt-2">
                <input
                  className="form-check-input"
                  type="checkbox"
                  id="newsletterConsent"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                />
                <label className="form-check-label text-muted" htmlFor="newsletterConsent" style={{ fontSize: '0.8rem' }}>
                  I agree to receive communications in accordance with the Privacy Policy.
                </label>
              </div>
            </form>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-4 border-top d-flex flex-column flex-md-row justify-content-between align-items-center gap-2" style={{ fontSize: '0.85rem' }}>
          <div className="text-muted">
            &copy; {new Date().getFullYear()} NextHire Technologies Pvt. Ltd. All rights reserved. Built with Bootstrap 5 & React.
          </div>
          <div className="d-flex gap-4">
            <Link to="/about" className="text-muted">About</Link>
            <Link to="/contact" className="text-muted">Contact</Link>
            <span className="text-muted">Privacy Policy</span>
            <span className="text-muted">Terms of Service</span>
            <span className="text-muted">Security</span>
          </div>
        </div>
      </div>

      {showScrollTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="btn btn-navy rounded-circle shadow-lg position-fixed d-flex align-items-center justify-content-center"
          style={{
            width: '44px',
            height: '44px',
            right: '22px',
            bottom: '22px',
            zIndex: 1040,
            padding: 0,
          }}
          title="Back to top"
          aria-label="Back to top"
        >
          <i className="bi bi-arrow-up fs-5"></i>
        </button>
      )}
    </footer>
  );
};

export default Footer;
