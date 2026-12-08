import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../../components/common/Navbar';
import Footer from '../../components/common/Footer';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { DEFAULT_PLANS } from '../../data/defaultShowcaseData';

const Pricing = () => {
  const [plans, setPlans] = useState(DEFAULT_PLANS);
  const { isAuthenticated, isEmployer } = useAuth();

  useEffect(() => {
    api.get('/employer/plans')
      .then((res) => {
        if (res.success && res.plans?.length > 0) setPlans(res.plans);
      })
      .catch(() => {});
  }, []);

  return (
    <div className="d-flex flex-column min-vh-100">
      <Navbar />

      <section className="bg-navy text-white py-5 text-center">
        <div className="container" style={{ maxWidth: '780px' }}>
          <span className="badge badge-soft-info px-3 py-2 rounded-pill mb-3 fw-bold">
            Transparent Pricing
          </span>
          <h1 className="fw-extrabold mb-3">Simple, Transparent Plans for Every Team</h1>
          <p className="opacity-90 lead">
            Whether you are hiring your first engineer or scaling a 500-person workforce, NextHire delivers verified talent and automated attendance tools.
          </p>
        </div>
      </section>

      <div className="container py-5 flex-grow-1">
        <div className="row g-4 align-items-stretch">
            {plans.map((plan) => {
              const isPopular = plan.code === 'STANDARD';
              return (
                <div key={plan.id} className="col-lg-3 col-md-6">
                  <div
                    className={`card p-4 h-100 d-flex flex-column ${
                      isPopular ? 'border-primary shadow-lg position-relative' : 'border-0 shadow-sm'
                    }`}
                    style={{ borderRadius: '16px' }}
                  >
                    {isPopular && (
                      <span
                        className="badge bg-primary position-absolute top-0 start-50 translate-middle px-3 py-2 rounded-pill text-uppercase"
                        style={{ fontSize: '0.75rem', letterSpacing: '0.5px' }}
                      >
                        Most Popular
                      </span>
                    )}

                    <div className="mb-4">
                      <h5 className="fw-bold mb-2">{plan.name}</h5>
                      <div className="d-flex align-items-baseline gap-1 my-3">
                        <span className="fs-1 fw-extrabold text-navy">
                          {plan.price === 0 ? 'Free' : `₹${plan.price.toLocaleString('en-IN')}`}
                        </span>
                        {plan.price > 0 && <span className="text-muted small">/ {plan.validityDays} days</span>}
                      </div>
                      <div className="badge badge-soft-primary mb-2">
                        {plan.jobPostingLimit} Job {plan.jobPostingLimit === 1 ? 'Post' : 'Posts'}
                      </div>
                      {plan.featuredJobs > 0 && (
                        <div className="badge badge-soft-warning ms-1 mb-2">
                          {plan.featuredJobs} Featured
                        </div>
                      )}
                    </div>

                    <ul className="list-unstyled d-flex flex-column gap-2 mb-4 flex-grow-1" style={{ fontSize: '0.88rem' }}>
                      {Array.isArray(plan.features) &&
                        plan.features.map((feat, idx) => (
                          <li key={idx} className="d-flex align-items-start gap-2">
                            <i className="bi bi-check-circle-fill text-success mt-1"></i>
                            <span>{feat}</span>
                          </li>
                        ))}
                    </ul>

                    <div className="mt-auto">
                      <Link
                        to={
                          isAuthenticated && isEmployer
                            ? '/employer/subscriptions'
                            : isAuthenticated
                            ? '/employer'
                            : '/register?role=EMPLOYER'
                        }
                        className={`btn w-100 py-2 fw-semibold ${isPopular ? 'btn-navy' : 'btn-outline-navy'}`}
                      >
                        {plan.price === 0 ? 'Start Free Trial' : 'Subscribe Now'}
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

        {/* Feature Comparison Highlights */}
        <div className="card border-0 shadow-sm p-4 mt-5">
          <h4 className="fw-bold mb-4 text-center">All NextHire Employer Plans Include</h4>
          <div className="row g-4 text-center">
            <div className="col-md-4">
              <i className="bi bi-shield-check text-primary fs-2 mb-2 d-block"></i>
              <h6 className="fw-bold">Verified Company Badge</h6>
              <p className="text-muted small">GST, CIN, and incorporation document verification.</p>
            </div>
            <div className="col-md-4">
              <i className="bi bi-sliders text-primary fs-2 mb-2 d-block"></i>
              <h6 className="fw-bold">Custom Screening Questions</h6>
              <p className="text-muted small">Filter candidates before they reach your review queue.</p>
            </div>
            <div className="col-md-4">
              <i className="bi bi-clock-history text-primary fs-2 mb-2 d-block"></i>
              <h6 className="fw-bold">Attendance Management</h6>
              <p className="text-muted small">Biometric face checks, PIN punch, and manual audit records.</p>
            </div>
          </div>
        </div>
      </div>

      <Footer />
    </div>
  );
};

export default Pricing;
