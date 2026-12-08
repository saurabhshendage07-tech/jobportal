import React, { useState } from 'react';
import Navbar from '../../components/common/Navbar';
import Footer from '../../components/common/Footer';
import { useToast } from '../../context/ToastContext';

export const About = () => {
  return (
    <div className="d-flex flex-column min-vh-100">
      <Navbar />

      <section className="bg-navy text-white py-5 text-center">
        <div className="container" style={{ maxWidth: '720px' }}>
          <h1 className="fw-extrabold mb-3">About NextHire</h1>
          <p className="opacity-90 lead">
            Building the next generation recruitment and workforce presence platform for India and the global talent economy.
          </p>
        </div>
      </section>

      <div className="container py-5 flex-grow-1">
        <div className="row g-5 align-items-center mb-5">
          <div className="col-lg-6">
            <span className="badge badge-soft-primary px-3 py-2 rounded-pill mb-3 fw-bold">Our Mission</span>
            <h2 className="fw-bold mb-3">Connecting Verified Ambition With Authentic Opportunities</h2>
            <p className="text-muted" style={{ lineHeight: '1.8' }}>
              NextHire was engineered from the ground up to address the fundamental challenges of modern recruitment: lack of verification, candidate ghosting, disjointed applicant pipelines, and unmonitored employee attendance.
            </p>
            <p className="text-muted" style={{ lineHeight: '1.8' }}>
              We unite recruitment with workforce operations—providing employers with rigorous screening questions, Razorpay-backed job subscriptions, applicant tracking, and camera-based biometric attendance verification.
            </p>
          </div>
          <div className="col-lg-6">
            <div className="card p-4 border-0 shadow-lg bg-light" style={{ borderRadius: '20px' }}>
              <div className="row g-4 text-center">
                <div className="col-6">
                  <div className="fs-1 fw-bold text-navy">100%</div>
                  <div className="text-muted small">Verified Employers</div>
                </div>
                <div className="col-6">
                  <div className="fs-1 fw-bold text-success">&lt; 48 hrs</div>
                  <div className="text-muted small">Application Response</div>
                </div>
                <div className="col-6">
                  <div className="fs-1 fw-bold text-info">99.8%</div>
                  <div className="text-muted small">System Uptime</div>
                </div>
                <div className="col-6">
                  <div className="fs-1 fw-bold text-warning">0%</div>
                  <div className="text-muted small">Unvetted Fraud Tolerated</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <Footer />
    </div>
  );
};

export const Contact = () => {
  const [formData, setFormData] = useState({ name: '', email: '', subject: '', message: '' });
  const [submitting, setSubmitting] = useState(false);
  const { success, warning } = useToast();

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.name || !formData.email || !formData.message) {
      warning('Please fill in all required fields.');
      return;
    }
    setSubmitting(true);
    setTimeout(() => {
      success('Thank you! Your inquiry has been dispatched to our support team.');
      setFormData({ name: '', email: '', subject: '', message: '' });
      setSubmitting(false);
    }, 600);
  };

  return (
    <div className="d-flex flex-column min-vh-100">
      <Navbar />

      <section className="bg-navy text-white py-5 text-center">
        <div className="container" style={{ maxWidth: '640px' }}>
          <h1 className="fw-extrabold mb-2">Get in Touch</h1>
          <p className="opacity-90">Have questions about posting jobs, employer verification, or subscriptions? We are here to help.</p>
        </div>
      </section>

      <div className="container py-5 flex-grow-1">
        <div className="row g-5">
          <div className="col-lg-6">
            <div className="card p-4 p-md-5 border-0 shadow-sm" style={{ borderRadius: '16px' }}>
              <h4 className="fw-bold mb-4">Send Us a Message</h4>
              <form onSubmit={handleSubmit}>
                <div className="mb-3">
                  <label className="form-label small fw-semibold">Your Name *</label>
                  <input
                    type="text"
                    className="form-control"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    required
                  />
                </div>
                <div className="mb-3">
                  <label className="form-label small fw-semibold">Email Address *</label>
                  <input
                    type="email"
                    className="form-control"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    required
                  />
                </div>
                <div className="mb-3">
                  <label className="form-label small fw-semibold">Subject</label>
                  <input
                    type="text"
                    className="form-control"
                    value={formData.subject}
                    onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                  />
                </div>
                <div className="mb-4">
                  <label className="form-label small fw-semibold">Message *</label>
                  <textarea
                    className="form-control"
                    rows={4}
                    value={formData.message}
                    onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                    required
                  />
                </div>
                <button type="submit" className="btn btn-navy w-100 py-2" disabled={submitting}>
                  {submitting ? 'Sending Message...' : 'Send Message'}
                </button>
              </form>
            </div>
          </div>

          <div className="col-lg-6">
            <div className="h-100 d-flex flex-column justify-content-center p-md-4">
              <h4 className="fw-bold mb-4">Corporate Headquarters</h4>
              <div className="d-flex align-items-start gap-3 mb-4">
                <div className="bg-light p-3 rounded-circle text-primary fs-4">
                  <i className="bi bi-geo-alt-fill"></i>
                </div>
                <div>
                  <h6 className="fw-bold mb-1">Office Location</h6>
                  <p className="text-muted small mb-0">
                    7th Floor, Cyber City Tech Park, Electronic City Phase 1,<br />
                    Bengaluru, Karnataka 560100, India
                  </p>
                </div>
              </div>

              <div className="d-flex align-items-start gap-3 mb-4">
                <div className="bg-light p-3 rounded-circle text-primary fs-4">
                  <i className="bi bi-envelope-fill"></i>
                </div>
                <div>
                  <h6 className="fw-bold mb-1">Email Inquiries</h6>
                  <p className="text-muted small mb-0">support@nexthire.example.com<br />enterprise@nexthire.example.com</p>
                </div>
              </div>

              <div className="d-flex align-items-start gap-3">
                <div className="bg-light p-3 rounded-circle text-primary fs-4">
                  <i className="bi bi-telephone-fill"></i>
                </div>
                <div>
                  <h6 className="fw-bold mb-1">Support Hotline</h6>
                  <p className="text-muted small mb-0">+91 (80) 4123 4567 / 1800-123-HIRE</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <Footer />
    </div>
  );
};

export default { About, Contact };
