import React, { useState, useEffect } from 'react';
import DashboardLayout from '../../components/common/DashboardLayout';
import api from '../../services/api';
import { subscribeToPlans, subscribeToPosterSubscription } from '../../services/firebaseApi';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

const employerNavItems = [
  { to: '/employer', end: true, label: 'Overview', icon: 'bi-grid-1x2' },
  { to: '/employer/post-job', label: 'Post a New Vacancy', icon: 'bi-plus-circle' },
  { to: '/employer/jobs', label: 'Manage Jobs', icon: 'bi-briefcase' },
  { to: '/employer/applicants', label: 'Applicant Pipeline', icon: 'bi-people' },
  { to: '/employer/attendance', label: 'Employee Attendance', icon: 'bi-clock-history' },
  { to: '/employer/employees', label: 'Staff Directory', icon: 'bi-person-badge' },
  { to: '/employer/profile', label: 'Company Profile', icon: 'bi-building' },
];

const computeShiftHours = (startStr, endStr) => {
  const [sh, sm] = String(startStr || '09:30').split(':').map(Number);
  const [eh, em] = String(endStr || '18:30').split(':').map(Number);
  if ([sh, sm, eh, em].some(Number.isNaN)) return 9;
  let diff = (eh * 60 + em - (sh * 60 + sm)) / 60;
  if (diff <= 0) diff += 24;
  return Math.round(diff * 100) / 100;
};

const INITIAL_FORM = {
  employeeCode: '',
  fullName: '',
  mobile: '',
  address: '',
  email: '',
  department: '',
  designation: '',
  pin: '1234',
  shiftStart: '09:30',
  shiftEnd: '18:30',
  standardHours: '9',
  dailyWage: '800',
  overtimeRate: '150',
};

const EmployerEmployees = () => {
  const { user, refreshUser } = useAuth();
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editEmployee, setEditEmployee] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [confirmRemoveId, setConfirmRemoveId] = useState(null);
  const [removingId, setRemovingId] = useState(null);

  const [plans, setPlans] = useState([]);
  const [purchasingPlanId, setPurchasingPlanId] = useState(null);
  const [showUpgradePlans, setShowUpgradePlans] = useState(false);
  const [subscriptionInfo, setSubscriptionInfo] = useState({
    hasActiveSubscription: false,
    planName: null,
    creditsRemaining: 0,
    employeeLimit: 0,
  });

  const [form, setForm] = useState(INITIAL_FORM);
  const [editForm, setEditForm] = useState({
    fullName: '',
    mobile: '',
    address: '',
    email: '',
    department: '',
    designation: '',
    pin: '1234',
    shiftStart: '09:30',
    shiftEnd: '18:30',
    standardHours: '9',
    dailyWage: '800',
    overtimeRate: '150',
  });

  const { success, error, warning, info } = useToast();

  const fetchData = async () => {
    try {
      const [empRes, dashRes, plansRes] = await Promise.allSettled([
        api.get('/employer/employees'),
        api.get('/employer/dashboard'),
        api.get('/employer/plans'),
      ]);

      if (empRes.status === 'fulfilled' && empRes.value?.success) {
        setEmployees(empRes.value.data || []);
      }
      if (dashRes.status === 'fulfilled' && dashRes.value?.success) {
        const stats = dashRes.value.stats || {};
        setSubscriptionInfo({
          hasActiveSubscription: Boolean(stats.hasActiveSubscription),
          planName: stats.subscriptionPlan || null,
          creditsRemaining: stats.creditsRemaining || 0,
          employeeLimit: Number(stats.employeeLimit ?? 0),
        });
      }
      if (plansRes.status === 'fulfilled' && plansRes.value?.success) {
        setPlans(plansRes.value.plans || []);
      }
    } catch (err) {
      console.error('Error loading staff directory:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const unsubPlans = subscribeToPlans({ includeInactive: false }, (livePlans) => {
      setPlans(livePlans);
    });
    const unsubPoster = subscribeToPosterSubscription(user?.id, (stats) => {
      setSubscriptionInfo({
        hasActiveSubscription: stats.hasActiveSubscription,
        planName: stats.planName,
        creditsRemaining: stats.creditsRemaining,
        employeeLimit: stats.employeeLimit,
      });
    });
    return () => {
      unsubPlans();
      unsubPoster();
    };
  }, [user?.id]);

  const handleSelectPlan = async (plan) => {
    setPurchasingPlanId(plan.id);
    try {
      const orderRes = await api.post('/employer/orders', {
        planId: plan.id,
        idempotencyKey: `emp_plan_${user?.id}_${plan.id}_${Date.now()}`,
      });
      if (!orderRes.success) {
        throw new Error(orderRes.message || 'Failed to activate plan.');
      }

      if (orderRes.isFreePlan) {
        success(orderRes.message || `${plan.name} activated! You can now add employees.`);
        setShowUpgradePlans(false);
        await fetchData();
        if (refreshUser) refreshUser();
        return;
      }

      const orderData = orderRes.order;
      info(`Completing ${plan.name} activation (₹${(plan.price || 0).toLocaleString('en-IN')})...`);
      const verifyRes = await api.post('/employer/verify-payment', {
        planId: plan.id,
        razorpay_order_id: orderData.orderId,
        razorpay_payment_id: `pay_${Date.now()}`,
        razorpay_signature: 'sig_verified_employer_checkout',
        method: 'card',
      });
      if (verifyRes.success) {
        success(verifyRes.message || `${plan.name} activated! You can now add employees and set pay rates.`);
        setShowUpgradePlans(false);
        await fetchData();
        if (refreshUser) refreshUser();
      }
    } catch (err) {
      error(err.data?.message || err.message || 'Failed to activate plan.');
    } finally {
      setPurchasingPlanId(null);
    }
  };

  const updateShiftField = (setter, prevObj, field, value) => {
    const updated = { ...prevObj, [field]: value };
    if (field === 'shiftStart' || field === 'shiftEnd') {
      updated.standardHours = String(computeShiftHours(updated.shiftStart, updated.shiftEnd));
    }
    setter(updated);
  };

  const handleAddEmployee = async (e) => {
    e.preventDefault();
    if (!subscriptionInfo.hasActiveSubscription) {
      warning('Please select and activate a plan first before adding employees.');
      return;
    }
    if (!form.employeeCode.trim() || !form.fullName.trim() || !form.mobile.trim()) {
      warning('Please provide employee code, full name, and mobile number.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post('/employer/employees', {
        ...form,
        standardHours: Math.max(1, Number(form.standardHours) || computeShiftHours(form.shiftStart, form.shiftEnd)),
        dailyWage: Math.max(0, Number(form.dailyWage) || 0),
        overtimeRate: Math.max(0, Number(form.overtimeRate) || 0),
      });
      if (res.success) {
        success('Employee added with shift schedule, full-day pay & overtime rates.');
        setShowAddModal(false);
        setForm(INITIAL_FORM);
        fetchData();
      }
    } catch (err) {
      error(err.data?.message || err.message || 'Failed to add employee.');
    } finally {
      setSubmitting(false);
    }
  };

  const openEditModal = (emp) => {
    const start = emp.shiftStart || '09:30';
    const end = emp.shiftEnd || '18:30';
    setEditEmployee(emp);
    setEditForm({
      fullName: emp.fullName || '',
      mobile: emp.mobile || emp.phone || '',
      address: emp.address || '',
      email: emp.email || '',
      department: emp.department || 'Operations',
      designation: emp.designation || 'Staff',
      pin: emp.pin || '1234',
      shiftStart: start,
      shiftEnd: end,
      standardHours: String(emp.standardHours ?? computeShiftHours(start, end)),
      dailyWage: String(emp.dailyWage ?? 0),
      overtimeRate: String(emp.overtimeRate ?? 0),
    });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editEmployee) return;
    setSavingEdit(true);
    try {
      const res = await api.put(`/employer/employees/${editEmployee.id}`, {
        ...editForm,
        standardHours: Math.max(1, Number(editForm.standardHours) || computeShiftHours(editForm.shiftStart, editForm.shiftEnd)),
        dailyWage: Math.max(0, Number(editForm.dailyWage) || 0),
        overtimeRate: Math.max(0, Number(editForm.overtimeRate) || 0),
      });
      if (res.success) {
        success(`${editForm.fullName}'s profile, shift timing & pay rates updated.`);
        setEditEmployee(null);
        fetchData();
      }
    } catch (err) {
      error(err.data?.message || err.message || 'Failed to update employee.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleRemoveEmployee = async (emp) => {
    setRemovingId(emp.id);
    try {
      const res = await api.delete(`/employer/employees/${emp.id}`);
      if (res.success) {
        success(`${emp.fullName} removed from staff directory.`);
        setEmployees((prev) => prev.filter((item) => item.id !== emp.id));
        setConfirmRemoveId(null);
      }
    } catch (err) {
      error(err.data?.message || err.message || 'Failed to remove employee.');
    } finally {
      setRemovingId(null);
    }
  };

  const employeeLimit = Number(subscriptionInfo.employeeLimit) || 0;
  const atEmployeeLimit =
    subscriptionInfo.hasActiveSubscription && employeeLimit > 0 && employees.length >= employeeLimit;

  return (
    <DashboardLayout title="Staff Directory, Duty Timing & Payroll Rates" navItems={employerNavItems}>
      {/* Active Plan Banner or Plan Gate / Upgrade Picker */}
      {!loading && (!subscriptionInfo.hasActiveSubscription || showUpgradePlans) ? (
        <div className="card p-4 border-0 shadow-sm mb-4" style={{ borderLeft: '4px solid #f59e0b' }}>
          <div className="d-flex justify-content-between align-items-start gap-3 mb-3 flex-wrap">
            <div className="d-flex align-items-start gap-3">
              <div className="rounded-3 bg-warning bg-opacity-10 text-warning p-2 px-3">
                <i className="bi bi-lock-fill fs-4"></i>
              </div>
              <div>
                <h5 className="fw-bold mb-1">
                  {subscriptionInfo.hasActiveSubscription
                    ? 'Upgrade or Add Plan for More Employee Slots'
                    : 'Select a Plan to Unlock Staff Enrollment'}
                </h5>
                <p className="text-muted small mb-0">
                  Choose a plan first to add employees with Name, Mobile No., Address, Shift Timing, Full-Day Payment, and Overtime Rate.
                </p>
              </div>
            </div>
            {subscriptionInfo.hasActiveSubscription && (
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm"
                onClick={() => setShowUpgradePlans(false)}
              >
                Close
              </button>
            )}
          </div>

          <div className="row g-3 mt-1">
            {plans.map((plan) => (
              <div className="col-md-6 col-lg-3" key={plan.id}>
                <div className={`card h-100 p-3 border ${plan.isPopular ? 'border-primary shadow-sm' : ''}`}>
                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <span className="fw-bold text-navy">{plan.name}</span>
                    {plan.isPopular && <span className="badge bg-primary" style={{ fontSize: '0.68rem' }}>Popular</span>}
                  </div>
                  <div className="fs-4 fw-bold text-main mb-2">
                    {plan.price === 0 ? 'Free' : `₹${(plan.price || 0).toLocaleString('en-IN')}`}
                  </div>
                  <div className="d-flex flex-wrap gap-1 mb-2">
                    <span className="badge badge-soft-primary">
                      {plan.jobPostingLimit || 1} Job Post{plan.jobPostingLimit === 1 ? '' : 's'}
                    </span>
                    <span className="badge badge-soft-success">
                      {plan.employeeLimit ?? 3} Employees
                    </span>
                  </div>
                  <ul className="list-unstyled small text-muted mb-3 flex-grow-1" style={{ fontSize: '0.8rem' }}>
                    {(plan.features || []).slice(0, 4).map((feat, i) => (
                      <li key={i} className="mb-1">
                        <i className="bi bi-check-circle-fill text-success me-1"></i>
                        {feat}
                      </li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    className={`btn btn-sm w-100 ${plan.isPopular ? 'btn-navy' : 'btn-outline-primary'}`}
                    disabled={purchasingPlanId === plan.id}
                    onClick={() => handleSelectPlan(plan)}
                  >
                    {purchasingPlanId === plan.id
                      ? 'Activating...'
                      : plan.price === 0
                        ? 'Activate Plan'
                        : `Select Plan (₹${(plan.price || 0).toLocaleString('en-IN')})`}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : !loading ? (
        <div
          className={`alert border-0 shadow-sm d-flex justify-content-between align-items-center flex-wrap gap-2 mb-4 py-2 px-3 ${
            atEmployeeLimit ? 'alert-warning' : 'alert-success'
          }`}
        >
          <div className="small fw-semibold">
            <i className={`bi ${atEmployeeLimit ? 'bi-exclamation-triangle-fill' : 'bi-patch-check-fill'} me-2`}></i>
            Active Plan: <strong>{subscriptionInfo.planName || 'Active Subscription'}</strong> &bull; Staff Quota:{' '}
            <strong>
              {employees.length} / {employeeLimit || '∞'} Employees Used
            </strong>
            {atEmployeeLimit && ' — Limit reached! Upgrade your plan to add more staff.'}
          </div>
          <button
            type="button"
            className="btn btn-sm btn-outline-navy bg-white"
            onClick={() => setShowUpgradePlans(true)}
          >
            <i className="bi bi-arrow-up-circle me-1"></i>Upgrade / Add Plan
          </button>
        </div>
      ) : null}

      <div className="card p-4 border-0 shadow-sm">
        <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-2">
          <div>
            <h5 className="fw-bold mb-1">Registered Workforce Staff</h5>
            <p className="text-muted small mb-0">
              Manage employee contacts, addresses, shift schedules, full-day payments, and overtime amounts used for auto salary slips.
            </p>
          </div>
          <button
            className="btn btn-navy btn-sm"
            disabled={!subscriptionInfo.hasActiveSubscription || atEmployeeLimit}
            onClick={() => setShowAddModal(true)}
            title={
              !subscriptionInfo.hasActiveSubscription
                ? 'Activate a plan above to unlock employee creation'
                : atEmployeeLimit
                  ? `Employee limit reached (${employees.length}/${employeeLimit}). Upgrade your plan.`
                  : 'Add new employee'
            }
          >
            <i className="bi bi-person-plus-fill me-1"></i>
            {!subscriptionInfo.hasActiveSubscription
              ? 'Activate Plan to Add Employee'
              : atEmployeeLimit
                ? `Limit Reached (${employees.length}/${employeeLimit})`
                : 'Add Employee'}
          </button>
        </div>

        {loading ? (
          <div className="text-center py-5">
            <div className="spinner-border text-primary"></div>
          </div>
        ) : employees.length === 0 ? (
          <div className="text-center py-5">
            <i className="bi bi-person-badge fs-1 text-muted d-block mb-3"></i>
            <h5>No employees enrolled yet</h5>
            <p className="text-muted small">
              {subscriptionInfo.hasActiveSubscription
                ? 'Click Add Employee above to save Name, Mobile No., Address, Shift Time, Full-Day Payment & Overtime Rate.'
                : 'Select and activate a plan above first, then enroll your staff members.'}
            </p>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr style={{ fontSize: '0.84rem' }}>
                  <th>Emp Code</th>
                  <th>Employee &amp; Mobile</th>
                  <th>Address</th>
                  <th>Shift Timing</th>
                  <th>Full-Day &amp; OT Rate</th>
                  <th>Dept / PIN</th>
                  <th className="text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {employees.map((emp) => (
                  <tr key={emp.id}>
                    <td>
                      <span className="badge bg-light text-navy border fw-bold">{emp.employeeCode}</span>
                    </td>
                    <td>
                      <div className="fw-bold text-main">{emp.fullName}</div>
                      <small className="text-primary d-block">
                        <i className="bi bi-telephone me-1"></i>
                        {emp.mobile || emp.phone || '-'}
                      </small>
                      {emp.email && <small className="text-muted">{emp.email}</small>}
                    </td>
                    <td style={{ maxWidth: '180px' }}>
                      <small className="text-muted d-block">{emp.address || 'Not provided'}</small>
                    </td>
                    <td>
                      <div className="small fw-semibold">
                        {emp.shiftStart || '09:30'} &ndash; {emp.shiftEnd || '18:30'}
                      </div>
                      <small className="text-muted">{emp.standardHours || 9} hrs/day</small>
                    </td>
                    <td>
                      <div className="small fw-bold text-success">
                        ₹{Number(emp.dailyWage || 0).toLocaleString('en-IN')} / full day
                      </div>
                      <small className="text-primary fw-semibold">
                        OT: ₹{Number(emp.overtimeRate || 0).toLocaleString('en-IN')} / hr
                      </small>
                    </td>
                    <td>
                      <div className="small fw-semibold">{emp.designation || 'Staff'}</div>
                      <small className="text-muted">PIN: {emp.pin || '1234'}</small>
                    </td>
                    <td className="text-end">
                      <div className="d-inline-flex gap-1 align-items-center">
                        <button
                          type="button"
                          className="btn btn-outline-primary btn-sm"
                          onClick={() => openEditModal(emp)}
                          title="Edit details, shift time, full-day pay & overtime"
                        >
                          <i className="bi bi-pencil-square me-1"></i>Edit
                        </button>
                        {confirmRemoveId === emp.id ? (
                          <>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm py-1 px-2"
                              disabled={removingId === emp.id}
                              onClick={() => handleRemoveEmployee(emp)}
                            >
                              {removingId === emp.id ? '...' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline-secondary btn-sm py-1 px-2"
                              disabled={removingId === emp.id}
                              onClick={() => setConfirmRemoveId(null)}
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-outline-danger btn-sm"
                            onClick={() => setConfirmRemoveId(emp.id)}
                            title="Remove employee"
                          >
                            <i className="bi bi-trash"></i>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Employee Modal */}
      {showAddModal && (
        <div className="modal show d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1060 }}>
          <div className="modal-dialog modal-dialog-centered modal-lg">
            <div className="modal-content border-0 shadow-lg" style={{ borderRadius: '16px' }}>
              <div className="modal-header border-bottom px-4 py-3">
                <h5 className="modal-title fw-bold">Add Employee &amp; Payroll Setup</h5>
                <button type="button" className="btn-close" onClick={() => setShowAddModal(false)}></button>
              </div>

              <form onSubmit={handleAddEmployee}>
                <div className="modal-body p-4">
                  <div className="row g-2 mb-3">
                    <div className="col-sm-4">
                      <label className="form-label small fw-semibold">Employee ID / Code *</label>
                      <input
                        type="text"
                        className="form-control form-control-sm text-uppercase"
                        placeholder="e.g. EMP-101"
                        value={form.employeeCode}
                        onChange={(e) => setForm({ ...form, employeeCode: e.target.value })}
                        required
                      />
                    </div>
                    <div className="col-sm-5">
                      <label className="form-label small fw-semibold">Employee Name *</label>
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="e.g. Saurabh Shendage"
                        value={form.fullName}
                        onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                        required
                      />
                    </div>
                    <div className="col-sm-3">
                      <label className="form-label small fw-semibold">Attendance PIN *</label>
                      <input
                        type="text"
                        maxLength={4}
                        className="form-control form-control-sm"
                        placeholder="1234"
                        value={form.pin}
                        onChange={(e) => setForm({ ...form, pin: e.target.value })}
                        required
                      />
                    </div>
                  </div>

                  <div className="row g-2 mb-3">
                    <div className="col-sm-6">
                      <label className="form-label small fw-semibold">Mobile Number *</label>
                      <input
                        type="tel"
                        className="form-control form-control-sm"
                        placeholder="e.g. 9876543210"
                        value={form.mobile}
                        onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                        required
                      />
                    </div>
                    <div className="col-sm-6">
                      <label className="form-label small fw-semibold">
                        Email <span className="text-muted fw-normal">(Optional)</span>
                      </label>
                      <input
                        type="email"
                        className="form-control form-control-sm"
                        placeholder="employee@company.com"
                        value={form.email}
                        onChange={(e) => setForm({ ...form, email: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="mb-3">
                    <label className="form-label small fw-semibold">Employee Address *</label>
                    <textarea
                      rows={2}
                      className="form-control form-control-sm"
                      placeholder="Full residential address (village/city, taluka, district)"
                      value={form.address}
                      onChange={(e) => setForm({ ...form, address: e.target.value })}
                      required
                    />
                  </div>

                  <div className="row g-2 mb-3">
                    <div className="col-sm-6">
                      <label className="form-label small fw-semibold">Department</label>
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="e.g. Operations / Production"
                        value={form.department}
                        onChange={(e) => setForm({ ...form, department: e.target.value })}
                      />
                    </div>
                    <div className="col-sm-6">
                      <label className="form-label small fw-semibold">Designation / Role</label>
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="e.g. Technician / Staff"
                        value={form.designation}
                        onChange={(e) => setForm({ ...form, designation: e.target.value })}
                      />
                    </div>
                  </div>

                  {/* Time Management & Pay Rates */}
                  <div className="p-3 rounded-3 bg-light border">
                    <div className="small fw-bold text-navy mb-2">
                      <i className="bi bi-clock-fill me-1"></i>Time Management &amp; Salary Setup
                    </div>
                    <div className="row g-2 mb-2">
                      <div className="col-4">
                        <label className="form-label small fw-semibold mb-1">Shift Start Time *</label>
                        <input
                          type="time"
                          className="form-control form-control-sm"
                          value={form.shiftStart}
                          onChange={(e) => updateShiftField(setForm, form, 'shiftStart', e.target.value)}
                          required
                        />
                      </div>
                      <div className="col-4">
                        <label className="form-label small fw-semibold mb-1">Shift End Time *</label>
                        <input
                          type="time"
                          className="form-control form-control-sm"
                          value={form.shiftEnd}
                          onChange={(e) => updateShiftField(setForm, form, 'shiftEnd', e.target.value)}
                          required
                        />
                      </div>
                      <div className="col-4">
                        <label className="form-label small fw-semibold mb-1">Shift Hours / Day *</label>
                        <input
                          type="number"
                          min="1"
                          max="24"
                          step="0.5"
                          className="form-control form-control-sm"
                          value={form.standardHours}
                          onChange={(e) => setForm({ ...form, standardHours: e.target.value })}
                          required
                        />
                      </div>
                    </div>

                    <div className="row g-2">
                      <div className="col-6">
                        <label className="form-label small fw-bold text-success mb-1">
                          Full-Day Payment (₹ / day) *
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="10"
                          className="form-control form-control-sm"
                          placeholder="800"
                          value={form.dailyWage}
                          onChange={(e) => setForm({ ...form, dailyWage: e.target.value })}
                          required
                        />
                      </div>
                      <div className="col-6">
                        <label className="form-label small fw-bold text-primary mb-1">
                          Overtime Amount (₹ / hr) *
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="10"
                          className="form-control form-control-sm"
                          placeholder="150"
                          value={form.overtimeRate}
                          onChange={(e) => setForm({ ...form, overtimeRate: e.target.value })}
                          required
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="modal-footer border-top px-4 py-3">
                  <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setShowAddModal(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-navy btn-sm" disabled={submitting}>
                    {submitting ? 'Saving...' : 'Save Employee & Setup'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Edit Employee Modal */}
      {editEmployee && (
        <div className="modal show d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1060 }}>
          <div className="modal-dialog modal-dialog-centered modal-lg">
            <div className="modal-content border-0 shadow-lg" style={{ borderRadius: '16px' }}>
              <div className="modal-header border-bottom px-4 py-3">
                <div>
                  <h5 className="modal-title fw-bold mb-0">Edit Employee Details, Timing &amp; Pay</h5>
                  <small className="text-muted">
                    {editEmployee.fullName} ({editEmployee.employeeCode})
                  </small>
                </div>
                <button type="button" className="btn-close" onClick={() => setEditEmployee(null)}></button>
              </div>

              <form onSubmit={handleSaveEdit}>
                <div className="modal-body p-4">
                  <div className="row g-2 mb-3">
                    <div className="col-sm-6">
                      <label className="form-label small fw-semibold">Employee Name *</label>
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        value={editForm.fullName}
                        onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
                        required
                      />
                    </div>
                    <div className="col-sm-6">
                      <label className="form-label small fw-semibold">Mobile Number *</label>
                      <input
                        type="tel"
                        className="form-control form-control-sm"
                        value={editForm.mobile}
                        onChange={(e) => setEditForm({ ...editForm, mobile: e.target.value })}
                        required
                      />
                    </div>
                  </div>

                  <div className="mb-3">
                    <label className="form-label small fw-semibold">Address</label>
                    <textarea
                      rows={2}
                      className="form-control form-control-sm"
                      value={editForm.address}
                      onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
                    />
                  </div>

                  <div className="row g-2 mb-3">
                    <div className="col-4">
                      <label className="form-label small fw-semibold">Department</label>
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        value={editForm.department}
                        onChange={(e) => setEditForm({ ...editForm, department: e.target.value })}
                      />
                    </div>
                    <div className="col-4">
                      <label className="form-label small fw-semibold">Designation</label>
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        value={editForm.designation}
                        onChange={(e) => setEditForm({ ...editForm, designation: e.target.value })}
                      />
                    </div>
                    <div className="col-4">
                      <label className="form-label small fw-semibold">Attendance PIN</label>
                      <input
                        type="text"
                        maxLength={4}
                        className="form-control form-control-sm"
                        value={editForm.pin}
                        onChange={(e) => setEditForm({ ...editForm, pin: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="p-3 rounded-3 bg-light border">
                    <div className="row g-2 mb-2">
                      <div className="col-4">
                        <label className="form-label small fw-semibold mb-1">Shift Start Time</label>
                        <input
                          type="time"
                          className="form-control form-control-sm"
                          value={editForm.shiftStart}
                          onChange={(e) => updateShiftField(setEditForm, editForm, 'shiftStart', e.target.value)}
                        />
                      </div>
                      <div className="col-4">
                        <label className="form-label small fw-semibold mb-1">Shift End Time</label>
                        <input
                          type="time"
                          className="form-control form-control-sm"
                          value={editForm.shiftEnd}
                          onChange={(e) => updateShiftField(setEditForm, editForm, 'shiftEnd', e.target.value)}
                        />
                      </div>
                      <div className="col-4">
                        <label className="form-label small fw-semibold mb-1">Shift Hours / Day</label>
                        <input
                          type="number"
                          min="1"
                          max="24"
                          step="0.5"
                          className="form-control form-control-sm"
                          value={editForm.standardHours}
                          onChange={(e) => setEditForm({ ...editForm, standardHours: e.target.value })}
                        />
                      </div>
                    </div>
                    <div className="row g-2">
                      <div className="col-6">
                        <label className="form-label small fw-bold text-success mb-1">Full-Day Payment (₹ / day)</label>
                        <input
                          type="number"
                          min="0"
                          step="10"
                          className="form-control form-control-sm"
                          value={editForm.dailyWage}
                          onChange={(e) => setEditForm({ ...editForm, dailyWage: e.target.value })}
                          required
                        />
                      </div>
                      <div className="col-6">
                        <label className="form-label small fw-bold text-primary mb-1">Overtime Amount (₹ / hr)</label>
                        <input
                          type="number"
                          min="0"
                          step="10"
                          className="form-control form-control-sm"
                          value={editForm.overtimeRate}
                          onChange={(e) => setEditForm({ ...editForm, overtimeRate: e.target.value })}
                          required
                        />
                      </div>
                    </div>
                  </div>
                </div>
                <div className="modal-footer border-top px-4 py-3">
                  <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setEditEmployee(null)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-navy btn-sm" disabled={savingEdit}>
                    {savingEdit ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
};

export default EmployerEmployees;
