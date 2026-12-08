import React, { useState, useEffect } from 'react';
import DashboardLayout from '../../components/common/DashboardLayout';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import confetti from 'canvas-confetti';

const employerNavItems = [
  { to: '/employer', end: true, label: 'Overview', icon: 'bi-grid-1x2' },
  { to: '/employer/post-job', label: 'Post a New Vacancy', icon: 'bi-plus-circle' },
  { to: '/employer/jobs', label: 'Manage Jobs', icon: 'bi-briefcase' },
  { to: '/employer/applicants', label: 'Applicant Pipeline', icon: 'bi-people' },
  { to: '/employer/subscriptions', label: 'Plans & Payments', icon: 'bi-credit-card' },
  { to: '/employer/attendance', label: 'Employee Attendance', icon: 'bi-clock-history' },
  { to: '/employer/employees', label: 'Staff Directory', icon: 'bi-person-badge' },
  { to: '/employer/profile', label: 'Company Profile', icon: 'bi-building' },
];

const EmployerSubscriptions = () => {
  const { user, refreshUser } = useAuth();
  const { success, error, info } = useToast();

  const [plans, setPlans] = useState([]);
  const [razorpayKeyId, setRazorpayKeyId] = useState('');
  const [isMockKey, setIsMockKey] = useState(false);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [processingPlanId, setProcessingPlanId] = useState(null);
  const [lastInvoice, setLastInvoice] = useState(null);

  const fetchPlansAndStats = async () => {
    try {
      const [planRes, dashRes] = await Promise.all([
        api.get('/employer/plans'),
        api.get('/employer/dashboard'),
      ]);

      if (planRes.success) {
        setPlans(planRes.plans);
        setRazorpayKeyId(planRes.razorpayKeyId);
        setIsMockKey(planRes.isMockKey);
      }
      if (dashRes.success) {
        setStats(dashRes.stats);
      }
    } catch (err) {
      console.error('Error fetching subscription data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPlansAndStats();
  }, []);

  const handlePurchase = async (plan) => {
    setProcessingPlanId(plan.id);

    try {
      // 1. Create order on backend
      const orderRes = await api.post('/employer/orders', {
        planId: plan.id,
        idempotencyKey: `idemp_${user?.id}_${plan.id}_${Date.now()}`,
      });

      if (!orderRes.success) {
        throw new Error(orderRes.message || 'Failed to create order.');
      }

      // If free plan, activated immediately without checkout
      if (orderRes.isFreePlan) {
        success(orderRes.message || 'Free Trial Plan activated successfully!');
        fetchPlansAndStats();
        if (refreshUser) refreshUser();
        setProcessingPlanId(null);
        return;
      }

      const orderData = orderRes.order;

      // 2. Open Razorpay Checkout Modal
      const options = {
        key: razorpayKeyId || 'rzp_test_sampleKey123',
        amount: orderData.amount,
        currency: orderData.currency || 'INR',
        name: 'NextHire Recruitment Platform',
        description: `${plan.name} (${plan.jobPostingLimit} Job Posts)`,
        order_id: orderData.orderId,
        handler: async (response) => {
          // 3. Verify Payment on Backend
          try {
            const verifyRes = await api.post('/employer/verify-payment', {
              planId: plan.id,
              razorpay_order_id: response.razorpay_order_id || orderData.orderId,
              razorpay_payment_id: response.razorpay_payment_id || `pay_${Date.now()}`,
              razorpay_signature: response.razorpay_signature || 'sig_mock_verified_signature_9988',
              method: 'card',
            });

            if (verifyRes.success) {
              try {
                confetti({ particleCount: 100, spread: 80, origin: { y: 0.6 } });
              } catch (e) {}

              success(verifyRes.message);
              setLastInvoice(verifyRes.invoiceNumber);
              fetchPlansAndStats();
              if (refreshUser) refreshUser();
            }
          } catch (verErr) {
            error(verErr.data?.message || 'Payment verification failed.');
          } finally {
            setProcessingPlanId(null);
          }
        },
        prefill: {
          name: user?.fullName || '',
          email: user?.email || '',
        },
        theme: {
          color: '#0f2a4a',
        },
        modal: {
          ondismiss: () => {
            setProcessingPlanId(null);
            info('Checkout closed without payment.');
          },
        },
      };

      // Check if real window.Razorpay SDK is available and not in mock mode
      if (window.Razorpay && !isMockKey) {
        const rzp = new window.Razorpay(options);
        rzp.open();
      } else {
        // Simulated local sandbox checkout modal prompt for instant demonstration
        info('Processing sandbox test transaction with server signature verification...', 4000);
        setTimeout(async () => {
          options.handler({
            razorpay_order_id: orderData.orderId,
            razorpay_payment_id: `pay_test_${Date.now()}`,
            razorpay_signature: 'sig_mock_verified_signature_9988',
          });
        }, 1200);
      }
    } catch (err) {
      error(err.data?.message || err.message || 'Payment order initiation failed.');
      setProcessingPlanId(null);
    }
  };

  return (
    <DashboardLayout title="Paid Job Posting & Subscription Plans" navItems={employerNavItems}>
      {/* Current Active Plan Status */}
      <div className="card p-4 border-0 bg-navy text-white shadow-sm mb-5" style={{ borderRadius: '16px' }}>
        <div className="row align-items-center g-3">
          <div className="col-lg-8">
            <span className="badge bg-primary text-uppercase mb-2">Current Active Subscription</span>
            <h4 className="fw-bold mb-1 text-white">{stats?.subscriptionPlan || 'No Active Plan'}</h4>
            <p className="opacity-90 small mb-0">
              Posting credits allow you to publish vacancies that remain live for the validity period.
            </p>
          </div>
          <div className="col-lg-4 text-lg-end">
            <div className="bg-white bg-opacity-10 p-3 rounded-3 d-inline-block text-start w-100" style={{ maxWidth: '280px' }}>
              <div className="small text-white-50">Remaining Credits</div>
              <div className="fs-3 fw-bold text-info">{stats?.creditsRemaining || 0} Posts</div>
              <small className="opacity-75 d-block">
                <i className="bi bi-star-fill text-warning me-1"></i>
                {stats?.featuredCreditsRemaining || 0} Featured Credits
              </small>
            </div>
          </div>
        </div>
      </div>

      {/* Invoice Banner if just purchased */}
      {lastInvoice && (
        <div className="alert alert-success d-flex align-items-center gap-2 mb-4">
          <i className="bi bi-check-circle-fill fs-4 text-success"></i>
          <div>
            <strong>Payment Confirmed!</strong> Invoice #{lastInvoice} has been generated and sent to your billing email.
          </div>
        </div>
      )}

      {/* Available Plans */}
      <h5 className="fw-bold mb-3">Select a Job Posting Plan</h5>
      <p className="text-muted small mb-4">
        All plans are billed in Indian Rupees (INR) with secure Razorpay checkout, instant activation, and GST invoices.
      </p>

      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-primary" role="status"></div>
        </div>
      ) : (
        <div className="row g-4 align-items-stretch">
          {plans.map((plan) => {
            const isStandard = plan.code === 'STANDARD';
            return (
              <div key={plan.id} className="col-lg-3 col-md-6">
                <div
                  className={`card p-4 h-100 d-flex flex-column ${
                    isStandard ? 'border-primary shadow-lg position-relative' : 'border-0 shadow-sm'
                  }`}
                  style={{ borderRadius: '16px' }}
                >
                  {isStandard && (
                    <span
                      className="badge bg-primary position-absolute top-0 start-50 translate-middle px-3 py-1 rounded-pill text-uppercase"
                      style={{ fontSize: '0.7rem' }}
                    >
                      Most Popular
                    </span>
                  )}

                  <div className="mb-4">
                    <h5 className="fw-bold mb-1">{plan.name}</h5>
                    <div className="d-flex align-items-baseline gap-1 my-3">
                      <span className="fs-2 fw-extrabold text-navy">
                        {plan.price === 0 ? 'Free' : `₹${plan.price.toLocaleString('en-IN')}`}
                      </span>
                      {plan.price > 0 && <span className="text-muted small">/ {plan.validityDays}d</span>}
                    </div>

                    <div className="d-flex flex-wrap gap-1">
                      <span className="badge badge-soft-primary">{plan.jobPostingLimit} Job Posts</span>
                      {plan.featuredJobs > 0 && (
                        <span className="badge badge-soft-warning">{plan.featuredJobs} Featured</span>
                      )}
                    </div>
                  </div>

                  <ul className="list-unstyled d-flex flex-column gap-2 mb-4 flex-grow-1" style={{ fontSize: '0.85rem' }}>
                    {Array.isArray(plan.features) &&
                      plan.features.map((feat, idx) => (
                        <li key={idx} className="d-flex align-items-start gap-2">
                          <i className="bi bi-check-circle-fill text-success mt-1"></i>
                          <span>{feat}</span>
                        </li>
                      ))}
                  </ul>

                  <button
                    className={`btn w-100 py-2 fw-semibold ${isStandard ? 'btn-navy' : 'btn-outline-navy'}`}
                    onClick={() => handlePurchase(plan)}
                    disabled={processingPlanId === plan.id}
                  >
                    {processingPlanId === plan.id ? (
                      <>
                        <span className="spinner-border spinner-border-sm me-2"></span>Processing...
                      </>
                    ) : plan.price === 0 ? (
                      'Activate Free Plan'
                    ) : (
                      <>
                        <i className="bi bi-shield-check me-1"></i>Pay ₹{plan.price.toLocaleString('en-IN')}
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Payment Security Notice */}
      <div className="card p-3 bg-light border-0 mt-5">
        <div className="d-flex align-items-center gap-3">
          <i className="bi bi-lock-fill text-success fs-3"></i>
          <div>
            <h6 className="mb-0 fw-bold">Bank-Grade Payment Security & Verification</h6>
            <small className="text-muted">
              Payments are processed using Razorpay with 256-bit SSL encryption, server-side HMAC signature verification, and automated GST billing receipts.
            </small>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default EmployerSubscriptions;
