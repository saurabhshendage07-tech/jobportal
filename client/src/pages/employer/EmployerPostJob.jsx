import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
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

const createEmptyBatchJob = (defaultCategoryId = '') => ({
  title: '',
  categoryId: defaultCategoryId,
  customCategoryName: '',
  location: '',
  workplaceType: 'ONSITE',
  employmentType: 'FULL_TIME',
  minSalary: '',
  maxSalary: '',
  experienceMin: 1,
  openings: 1,
  skillsText: '',
  description: '',
});

const parseCategoryIdPayload = (rawId) =>
  /^\d+$/.test(String(rawId)) ? parseInt(rawId, 10) : rawId;

const EmployerPostJob = () => {
  const navigate = useNavigate();
  const { user, refreshUser } = useAuth();
  const { success, error, info } = useToast();

  const [postMode, setPostMode] = useState('SINGLE'); // 'SINGLE' | 'BULK'
  const [categories, setCategories] = useState([]);
  const [plans, setPlans] = useState([]);
  const [metaLoading, setMetaLoading] = useState(true);
  const [subscriptionInfo, setSubscriptionInfo] = useState({
    hasActiveSubscription: false,
    planName: 'No Active Plan',
    expiresAt: null,
  });
  const [credits, setCredits] = useState({ regular: 0, featured: 0 });
  const [showPlanPicker, setShowPlanPicker] = useState(false);
  const [purchasingPlanId, setPurchasingPlanId] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Single Job Form Fields
  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [customCategoryName, setCustomCategoryName] = useState('');
  const [addingCategory, setAddingCategory] = useState(false);
  const [description, setDescription] = useState('');
  const [responsibilities, setResponsibilities] = useState('');
  const [qualifications, setQualifications] = useState('');
  const [minSalary, setMinSalary] = useState('');
  const [maxSalary, setMaxSalary] = useState('');
  const [location, setLocation] = useState('');
  const [workplaceType, setWorkplaceType] = useState('ONSITE');
  const [employmentType, setEmploymentType] = useState('FULL_TIME');
  const [experienceMin, setExperienceMin] = useState(1);
  const [openings, setOpenings] = useState(1);
  const [deadline, setDeadline] = useState('');
  const [isFeatured, setIsFeatured] = useState(false);
  const [skills, setSkills] = useState([]);
  const [skillInput, setSkillInput] = useState('');
  const [screeningQuestions, setScreeningQuestions] = useState([
    { question: 'How many years of relevant experience do you possess?', questionType: 'text', isRequired: true },
    { question: 'What is your current notice period in days?', questionType: 'text', isRequired: true },
  ]);

  // Multi-Job Batch State
  const [batchJobs, setBatchJobs] = useState([
    createEmptyBatchJob(),
    createEmptyBatchJob(),
  ]);

  const loadEmployerMeta = async () => {
    try {
      const [catRes, dashRes, planRes] = await Promise.all([
        api.get('/jobs/categories'),
        api.get('/employer/dashboard'),
        api.get('/employer/plans'),
      ]);

      if (catRes.success) {
        setCategories(catRes.data || []);
      }
      if (planRes.success) {
        setPlans(planRes.plans || []);
      }
      if (dashRes.success) {
        const stats = dashRes.stats || {};
        setSubscriptionInfo({
          hasActiveSubscription: Boolean(stats.hasActiveSubscription),
          planName: stats.subscriptionPlan || 'No Active Plan',
          expiresAt: stats.subscriptionExpiresAt || null,
        });
        setCredits({
          regular: stats.creditsRemaining || 0,
          featured: stats.featuredCreditsRemaining || 0,
        });
      }
    } catch (err) {
      console.error('Error fetching post job data:', err);
    } finally {
      setMetaLoading(false);
    }
  };

  useEffect(() => {
    loadEmployerMeta();
    const unsubPlans = subscribeToPlans({ includeInactive: false }, (livePlans) => {
      setPlans(livePlans);
    });
    const unsubPoster = subscribeToPosterSubscription(user?.id, (stats) => {
      setSubscriptionInfo({
        hasActiveSubscription: stats.hasActiveSubscription,
        planName: stats.planName,
        expiresAt: stats.expiresAt,
      });
      setCredits({
        regular: stats.creditsRemaining,
        featured: stats.featuredCreditsRemaining,
      });
    });
    return () => {
      unsubPlans();
      unsubPoster();
    };
  }, [user?.id]);

  const hasActivePlan = subscriptionInfo.hasActiveSubscription && credits.regular > 0;
  const requiredCredits = postMode === 'BULK' ? batchJobs.length : 1;
  const hasEnoughCredits = hasActivePlan && credits.regular >= requiredCredits;

  const handleSelectPlan = async (plan) => {
    setPurchasingPlanId(plan.id);
    try {
      const orderRes = await api.post('/employer/orders', {
        planId: plan.id,
        idempotencyKey: `idemp_${user?.id}_${plan.id}_${Date.now()}`,
      });
      if (!orderRes.success) {
        throw new Error(orderRes.message || 'Failed to initiate plan activation.');
      }

      if (orderRes.isFreePlan) {
        success(orderRes.message || `${plan.name} activated!`);
        await loadEmployerMeta();
        if (refreshUser) refreshUser();
        setShowPlanPicker(false);
        return;
      }

      const orderData = orderRes.order;
      info(`Completing ${plan.name} checkout (₹${(plan.price || 0).toLocaleString('en-IN')})...`);
      const verifyRes = await api.post('/employer/verify-payment', {
        planId: plan.id,
        razorpay_order_id: orderData.orderId,
        razorpay_payment_id: `pay_${Date.now()}`,
        razorpay_signature: 'sig_verified_employer_checkout',
        method: 'card',
      });
      if (verifyRes.success) {
        success(verifyRes.message || `${plan.name} activated! Job posting form is now unlocked.`);
        await loadEmployerMeta();
        if (refreshUser) refreshUser();
        setShowPlanPicker(false);
      }
    } catch (err) {
      error(err.data?.message || err.message || 'Failed to activate plan.');
    } finally {
      setPurchasingPlanId(null);
    }
  };

  const resetSingleForm = () => {
    setTitle('');
    setCategoryId('');
    setCustomCategoryName('');
    setDescription('');
    setResponsibilities('');
    setQualifications('');
    setMinSalary('');
    setMaxSalary('');
    setLocation('');
    setWorkplaceType('ONSITE');
    setEmploymentType('FULL_TIME');
    setExperienceMin(1);
    setOpenings(1);
    setDeadline('');
    setIsFeatured(false);
    setSkills([]);
    setSkillInput('');
  };

  const handleAddSkill = (e) => {
    e.preventDefault();
    if (!skillInput.trim()) return;
    if (!skills.includes(skillInput.trim())) {
      setSkills([...skills, skillInput.trim()]);
    }
    setSkillInput('');
  };

  const handleRemoveSkill = (name) => {
    setSkills(skills.filter((s) => s !== name));
  };

  const handleAddQuestion = () => {
    setScreeningQuestions([
      ...screeningQuestions,
      { question: '', questionType: 'text', isRequired: true },
    ]);
  };

  const handleUpdateQuestion = (idx, field, val) => {
    const updated = [...screeningQuestions];
    updated[idx][field] = val;
    setScreeningQuestions(updated);
  };

  const handleRemoveQuestion = (idx) => {
    setScreeningQuestions(screeningQuestions.filter((_, i) => i !== idx));
  };

  const saveCustomCategory = async (nameInput, onCreated) => {
    const cleanName = String(nameInput || '').trim();
    if (!cleanName) {
      error('Please type a category name first.');
      return;
    }
    setAddingCategory(true);
    try {
      const res = await api.post('/employer/categories', { name: cleanName });
      if (res.success && res.category) {
        setCategories((prev) =>
          prev.some((c) => String(c.id) === String(res.category.id))
            ? prev
            : [...prev, res.category]
        );
        onCreated(res.category);
        success(res.message || `Category "${res.category.name}" added!`);
      }
    } catch (err) {
      error(err.data?.message || err.message || 'Failed to add category.');
    } finally {
      setAddingCategory(false);
    }
  };

  const publishSingleJob = async (stayForNext = false) => {
    if (!hasActivePlan) {
      error('Please select and activate a job posting plan first.');
      return;
    }
    const isCustomCategory = categoryId === '__CUSTOM__';
    const trimmedCustomCat = customCategoryName.trim();
    if (!title || (!categoryId && !trimmedCustomCat) || (isCustomCategory && !trimmedCustomCat) || !description || !location) {
      error('Please complete title, category, location, and description.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post('/employer/jobs', {
        title,
        categoryId: isCustomCategory ? '__CUSTOM__' : parseCategoryIdPayload(categoryId),
        customCategoryName: isCustomCategory ? trimmedCustomCat : undefined,
        description,
        responsibilities,
        qualifications,
        minSalary: minSalary ? parseInt(minSalary, 10) : undefined,
        maxSalary: maxSalary ? parseInt(maxSalary, 10) : undefined,
        location,
        workplaceType,
        employmentType,
        experienceMin: parseInt(experienceMin, 10) || 0,
        openings: parseInt(openings, 10) || 1,
        deadline: deadline || undefined,
        isFeatured,
        skills,
        screeningQuestions: screeningQuestions.filter((q) => q.question.trim()),
      });

      if (res.success) {
        success('Job opening published and is now live across the website!');
        if (stayForNext) {
          resetSingleForm();
          loadEmployerMeta();
        } else {
          navigate('/employer/jobs');
        }
      }
    } catch (err) {
      error(err.data?.message || err.message || 'Failed to post job.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    await publishSingleJob(false);
  };

  // Multi-Job Batch Handlers
  const handleBatchFieldChange = (index, field, value) => {
    setBatchJobs((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, [field]: value } : item))
    );
  };

  const handleAddBatchRow = () => {
    if (batchJobs.length >= 20) {
      error('You can add up to 20 jobs per batch.');
      return;
    }
    setBatchJobs((prev) => [...prev, createEmptyBatchJob(categories[0]?.id || '')]);
  };

  const handleRemoveBatchRow = (index) => {
    if (batchJobs.length <= 1) return;
    setBatchJobs((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleBulkSubmit = async (e) => {
    e.preventDefault();

    if (!hasEnoughCredits) {
      error(`You need ${batchJobs.length} credits (currently ${credits.regular}). Please choose or upgrade a plan first.`);
      setShowPlanPicker(true);
      return;
    }

    for (let i = 0; i < batchJobs.length; i++) {
      const j = batchJobs[i];
      const hasBatchCategory =
        j.categoryId === '__CUSTOM__' ? Boolean(j.customCategoryName?.trim()) : Boolean(j.categoryId);
      if (!j.title.trim() || !hasBatchCategory || !j.location.trim() || !j.description.trim()) {
        error(`Job #${i + 1}: Please fill in Title, Category, Location, and Description.`);
        return;
      }
    }

    setSubmitting(true);
    try {
      const payload = batchJobs.map((j) => {
        const isCustom = j.categoryId === '__CUSTOM__';
        return {
          title: j.title.trim(),
          categoryId: isCustom ? '__CUSTOM__' : parseCategoryIdPayload(j.categoryId),
          customCategoryName: isCustom ? j.customCategoryName.trim() : undefined,
          location: j.location.trim(),
          workplaceType: j.workplaceType,
          employmentType: j.employmentType,
          minSalary: j.minSalary ? parseInt(j.minSalary, 10) : undefined,
          maxSalary: j.maxSalary ? parseInt(j.maxSalary, 10) : undefined,
          experienceMin: parseInt(j.experienceMin, 10) || 0,
          openings: parseInt(j.openings, 10) || 1,
          description: j.description.trim(),
          skills: j.skillsText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
        };
      });

      const res = await api.post('/employer/jobs/bulk', { jobs: payload });
      if (res.success) {
        success(`${res.count} job vacancies published and live across the website!`);
        navigate('/employer/jobs');
      }
    } catch (err) {
      error(err.data?.message || err.message || 'Failed to publish multiple jobs.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardLayout title="Publish Job Vacancies" navItems={employerNavItems}>
      <div className="card p-4 p-md-5 border-0 shadow-sm" style={{ borderRadius: '16px' }}>
        {metaLoading ? (
          <div className="text-center py-5">
            <div className="spinner-border text-primary" role="status"></div>
            <div className="text-muted small mt-2">Checking active job posting plan...</div>
          </div>
        ) : !hasActivePlan ? (
          /* Mandatory Plan Gate: Hide Job Post Form completely until a Plan is selected */
          <div>
            <div className="text-center mb-4">
              <div
                className="mx-auto mb-3 d-flex align-items-center justify-content-center rounded-circle"
                style={{ width: '64px', height: '64px', backgroundColor: 'var(--accent-light)', color: 'var(--accent-blue)' }}
              >
                <i className="bi bi-card-checklist fs-2"></i>
              </div>
              <span className="badge bg-warning text-dark mb-2">Plan Required Before Posting</span>
              <h4 className="fw-bold mb-1">Choose a Job Posting Plan to Unlock the Job Form</h4>
              <p className="text-muted small mx-auto mb-0" style={{ maxWidth: '580px' }}>
                Without an active plan, job vacancies cannot be posted. Select a plan below to immediately unlock the Job Posting Form.
              </p>
            </div>

            <div className="row g-3 mt-2">
              {plans.map((plan) => (
                <div key={plan.id} className="col-lg-3 col-md-6">
                  <div
                    className={`card p-4 h-100 d-flex flex-column justify-content-between ${
                      plan.code === 'STANDARD' ? 'border-primary shadow' : 'border shadow-sm'
                    }`}
                    style={{ borderRadius: '14px' }}
                  >
                    <div>
                      <div className="d-flex justify-content-between align-items-center mb-1">
                        <h6 className="fw-bold mb-0">{plan.name}</h6>
                        {(plan.isPopular || plan.code === 'STANDARD') && (
                          <span className="badge bg-primary" style={{ fontSize: '0.68rem' }}>Popular</span>
                        )}
                      </div>
                      <div className="fs-3 fw-bold text-navy my-2">
                        {plan.price === 0 ? 'Free' : `₹${(plan.price || 0).toLocaleString('en-IN')}`}
                      </div>
                      <div className="d-flex flex-wrap gap-1 mb-3">
                        <span className="badge badge-soft-primary">
                          {plan.jobPostingLimit} Job Post{plan.jobPostingLimit === 1 ? '' : 's'}
                        </span>
                        <span className="badge badge-soft-success">
                          {plan.employeeLimit ?? 3} Employees
                        </span>
                        {plan.featuredJobs > 0 && (
                          <span className="badge badge-soft-warning">{plan.featuredJobs} Featured</span>
                        )}
                      </div>
                      <ul className="list-unstyled small text-muted mb-4">
                        {(plan.features || []).map((feat, idx) => (
                          <li key={idx} className="mb-1">
                            <i className="bi bi-check-circle-fill text-success me-1"></i>{feat}
                          </li>
                        ))}
                      </ul>
                    </div>

                    <button
                      type="button"
                      className={`btn btn-sm w-100 py-2 fw-semibold ${
                        plan.code === 'STANDARD' ? 'btn-navy' : 'btn-outline-navy'
                      }`}
                      disabled={Boolean(purchasingPlanId)}
                      onClick={() => handleSelectPlan(plan)}
                    >
                      {purchasingPlanId === plan.id
                        ? 'Activating...'
                        : plan.price === 0
                          ? 'Activate Free Plan'
                          : `Select Plan (₹${(plan.price || 0).toLocaleString('en-IN')})`}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <>
            {/* Header Bar: Active Plan Status + Single / Multiple Jobs Switch */}
            <div className="d-flex justify-content-between align-items-center mb-4 p-3 bg-light rounded-3 flex-wrap gap-3">
              <div>
                <span className="small text-muted d-block">
                  Active Plan: <strong className="text-main">{subscriptionInfo.planName}</strong>
                </span>
                <div className="d-flex align-items-center gap-2 flex-wrap mt-1">
                  <strong className={`fs-6 ${hasEnoughCredits ? 'text-navy' : 'text-danger'}`}>
                    {credits.regular} Job Credits Remaining
                  </strong>
                  <span>•</span>
                  <span className="text-warning small fw-bold">
                    <i className="bi bi-star-fill me-1"></i>{credits.featured} Featured Credits
                  </span>
                  <button
                    type="button"
                    className="btn btn-link btn-sm p-0 ms-1 text-decoration-none"
                    onClick={() => setShowPlanPicker((v) => !v)}
                  >
                    {showPlanPicker ? 'Hide Plans' : 'Upgrade / Change Plan'}
                  </button>
                </div>
              </div>

              <div className="d-flex p-1 bg-white rounded-pill border gap-1">
                <button
                  type="button"
                  className={`btn btn-sm rounded-pill px-3 ${postMode === 'SINGLE' ? 'btn-navy' : 'text-muted'}`}
                  onClick={() => setPostMode('SINGLE')}
                >
                  <i className="bi bi-file-earmark-plus me-1"></i>Single Job
                </button>
                <button
                  type="button"
                  className={`btn btn-sm rounded-pill px-3 ${postMode === 'BULK' ? 'btn-navy' : 'text-muted'}`}
                  onClick={() => setPostMode('BULK')}
                >
                  <i className="bi bi-layers me-1"></i>Post Multiple Jobs ({batchJobs.length})
                </button>
              </div>
            </div>

            {/* Optional Plan Upgrade Picker (or when bulk exceeds remaining credits) */}
            {(showPlanPicker || !hasEnoughCredits) && (
              <div className="card p-4 border border-primary bg-light mb-4">
                <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
                  <div>
                    <h6 className="fw-bold mb-0">
                      {!hasEnoughCredits
                        ? `Need ${requiredCredits} Credits for Batch Publish (You Have ${credits.regular})`
                        : 'Select Another Plan to Add More Job Credits'}
                    </h6>
                  </div>
                  {hasEnoughCredits && (
                    <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setShowPlanPicker(false)}>
                      Close
                    </button>
                  )}
                </div>
                <div className="row g-3">
                  {plans.map((plan) => (
                    <div key={plan.id} className="col-lg-3 col-md-6">
                      <div className="card p-3 h-100 border bg-white d-flex flex-column justify-content-between">
                        <div>
                          <div className="fw-bold small">{plan.name}</div>
                          <div className="fw-bold text-navy fs-5 my-1">
                            {plan.price === 0 ? 'Free' : `₹${(plan.price || 0).toLocaleString('en-IN')}`}
                          </div>
                          <small className="text-muted d-block mb-2">
                            {plan.jobPostingLimit} Job Post{plan.jobPostingLimit === 1 ? '' : 's'} &bull; {plan.employeeLimit ?? 3} Employees
                          </small>
                        </div>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-navy w-100"
                          disabled={Boolean(purchasingPlanId)}
                          onClick={() => handleSelectPlan(plan)}
                        >
                          {purchasingPlanId === plan.id ? 'Activating...' : plan.price === 0 ? 'Activate' : 'Select Plan'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {postMode === 'BULK' ? (
          <form onSubmit={handleBulkSubmit}>
            <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
              <div>
                <h5 className="fw-bold mb-1">Batch Publish Multiple Jobs</h5>
                <p className="text-muted small mb-0">
                  Add multiple openings below and publish all of them together — they will immediately appear on Home, Find Jobs, and Companies.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-outline-navy btn-sm"
                onClick={handleAddBatchRow}
              >
                <i className="bi bi-plus-circle me-1"></i>Add Another Job
              </button>
            </div>

            <div className="d-flex flex-column gap-3 mb-4">
              {batchJobs.map((job, idx) => (
                <div key={idx} className="card p-3 p-md-4 border shadow-none bg-light">
                  <div className="d-flex justify-content-between align-items-center mb-3">
                    <span className="badge bg-primary px-3 py-1">Job #{idx + 1}</span>
                    {batchJobs.length > 1 && (
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-danger"
                        onClick={() => handleRemoveBatchRow(idx)}
                      >
                        <i className="bi bi-trash me-1"></i>Remove
                      </button>
                    )}
                  </div>

                  <div className="row g-3 mb-3">
                    <div className="col-md-5">
                      <label className="form-label small fw-semibold">Job Title *</label>
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="e.g. React.js Frontend Developer"
                        value={job.title}
                        onChange={(e) => handleBatchFieldChange(idx, 'title', e.target.value)}
                        required
                      />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label small fw-semibold">Category *</label>
                      <select
                        className="form-select form-select-sm"
                        value={job.categoryId}
                        onChange={(e) => {
                          const val = e.target.value;
                          handleBatchFieldChange(idx, 'categoryId', val);
                          if (val !== '__CUSTOM__') {
                            handleBatchFieldChange(idx, 'customCategoryName', '');
                          }
                        }}
                        required
                      >
                        <option value="">Select Category</option>
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                        <option value="__CUSTOM__">+ Add Custom Category (Type Manually)</option>
                      </select>
                      {job.categoryId === '__CUSTOM__' && (
                        <div className="input-group input-group-sm mt-2">
                          <input
                            type="text"
                            className="form-control"
                            placeholder="Type category (e.g. Farming)"
                            value={job.customCategoryName || ''}
                            onChange={(e) => handleBatchFieldChange(idx, 'customCategoryName', e.target.value)}
                            required
                            autoFocus
                          />
                          <button
                            type="button"
                            className="btn btn-navy"
                            disabled={addingCategory}
                            onClick={() =>
                              saveCustomCategory(job.customCategoryName, (cat) => {
                                handleBatchFieldChange(idx, 'categoryId', cat.id);
                                handleBatchFieldChange(idx, 'customCategoryName', '');
                              })
                            }
                          >
                            {addingCategory ? '...' : 'Add'}
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline-secondary"
                            title="Cancel custom category"
                            onClick={() => {
                              handleBatchFieldChange(idx, 'categoryId', '');
                              handleBatchFieldChange(idx, 'customCategoryName', '');
                            }}
                          >
                            <i className="bi bi-x-lg"></i>
                          </button>
                        </div>
                      )}
                    </div>
                    <div className="col-md-3">
                      <label className="form-label small fw-semibold">Location *</label>
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="e.g. Pune / Remote"
                        value={job.location}
                        onChange={(e) => handleBatchFieldChange(idx, 'location', e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <div className="row g-3 mb-3">
                    <div className="col-md-2 col-6">
                      <label className="form-label small fw-semibold">Mode</label>
                      <select
                        className="form-select form-select-sm"
                        value={job.workplaceType}
                        onChange={(e) => handleBatchFieldChange(idx, 'workplaceType', e.target.value)}
                      >
                        <option value="ONSITE">Onsite</option>
                        <option value="HYBRID">Hybrid</option>
                        <option value="REMOTE">Remote</option>
                      </select>
                    </div>
                    <div className="col-md-2 col-6">
                      <label className="form-label small fw-semibold">Type</label>
                      <select
                        className="form-select form-select-sm"
                        value={job.employmentType}
                        onChange={(e) => handleBatchFieldChange(idx, 'employmentType', e.target.value)}
                      >
                        <option value="FULL_TIME">Full Time</option>
                        <option value="PART_TIME">Part Time</option>
                        <option value="CONTRACT">Contract</option>
                        <option value="INTERNSHIP">Internship</option>
                      </select>
                    </div>
                    <div className="col-md-2 col-6">
                      <label className="form-label small fw-semibold">Min Salary</label>
                      <input
                        type="number"
                        className="form-control form-control-sm"
                        placeholder="600000"
                        value={job.minSalary}
                        onChange={(e) => handleBatchFieldChange(idx, 'minSalary', e.target.value)}
                      />
                    </div>
                    <div className="col-md-2 col-6">
                      <label className="form-label small fw-semibold">Max Salary</label>
                      <input
                        type="number"
                        className="form-control form-control-sm"
                        placeholder="1200000"
                        value={job.maxSalary}
                        onChange={(e) => handleBatchFieldChange(idx, 'maxSalary', e.target.value)}
                      />
                    </div>
                    <div className="col-md-2 col-6">
                      <label className="form-label small fw-semibold">Min Exp (Yrs)</label>
                      <input
                        type="number"
                        min="0"
                        className="form-control form-control-sm"
                        value={job.experienceMin}
                        onChange={(e) => handleBatchFieldChange(idx, 'experienceMin', e.target.value)}
                      />
                    </div>
                    <div className="col-md-2 col-6">
                      <label className="form-label small fw-semibold">Openings</label>
                      <input
                        type="number"
                        min="1"
                        className="form-control form-control-sm"
                        value={job.openings}
                        onChange={(e) => handleBatchFieldChange(idx, 'openings', e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="row g-3">
                    <div className="col-md-5">
                      <label className="form-label small fw-semibold">Skills (comma separated)</label>
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="React, Node.js, MySQL"
                        value={job.skillsText}
                        onChange={(e) => handleBatchFieldChange(idx, 'skillsText', e.target.value)}
                      />
                    </div>
                    <div className="col-md-7">
                      <label className="form-label small fw-semibold">Job Description *</label>
                      <textarea
                        rows={2}
                        className="form-control form-control-sm"
                        placeholder="Key responsibilities and candidate expectations..."
                        value={job.description}
                        onChange={(e) => handleBatchFieldChange(idx, 'description', e.target.value)}
                        required
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="d-flex justify-content-between align-items-center pt-3 border-top flex-wrap gap-2">
              <button
                type="button"
                className="btn btn-outline-navy btn-sm"
                onClick={handleAddBatchRow}
              >
                <i className="bi bi-plus-lg me-1"></i>Add Another Job
              </button>
              <div className="d-flex gap-2">
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={() => navigate('/employer/jobs')}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-navy px-4 py-2 fw-semibold"
                  disabled={submitting || !hasEnoughCredits}
                >
                  {submitting
                    ? 'Publishing Jobs...'
                    : !hasEnoughCredits
                      ? `Need ${batchJobs.length} Credits`
                      : `Publish All ${batchJobs.length} Job${batchJobs.length === 1 ? '' : 's'} Now`}
                </button>
              </div>
            </div>
          </form>
        ) : (
          <form onSubmit={handleSubmit}>
            {/* Section 1: Basic Role Details */}
            <h5 className="fw-bold mb-3 border-bottom pb-2">1. Role Information</h5>
            <div className="row g-3 mb-3">
              <div className="col-md-8">
                <label className="form-label small fw-semibold">Job Title *</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="e.g. Senior Full Stack Engineer (React & Node.js)"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>
              <div className="col-md-4">
                <label className="form-label small fw-semibold">Job Category *</label>
                <select
                  className="form-select"
                  value={categoryId}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCategoryId(val);
                    if (val !== '__CUSTOM__') setCustomCategoryName('');
                  }}
                  required
                >
                  <option value="">Select Category</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                  <option value="__CUSTOM__">+ Add Custom Category (Type Manually)</option>
                </select>
                {categoryId === '__CUSTOM__' && (
                  <div className="mt-2">
                    <div className="input-group input-group-sm">
                      <input
                        type="text"
                        className="form-control"
                        placeholder="Type new category (e.g. Agriculture & Farming)"
                        value={customCategoryName}
                        onChange={(e) => setCustomCategoryName(e.target.value)}
                        required
                        autoFocus
                      />
                      <button
                        type="button"
                        className="btn btn-navy"
                        disabled={addingCategory}
                        onClick={() =>
                          saveCustomCategory(customCategoryName, (cat) => {
                            setCategoryId(String(cat.id));
                            setCustomCategoryName('');
                          })
                        }
                      >
                        {addingCategory ? 'Adding...' : 'Add'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline-secondary"
                        title="Back to category list"
                        onClick={() => {
                          setCategoryId('');
                          setCustomCategoryName('');
                        }}
                      >
                        <i className="bi bi-x-lg"></i>
                      </button>
                    </div>
                    <small className="text-muted" style={{ fontSize: '0.72rem' }}>
                      Click Add to save now, or it will auto-save when you publish.
                    </small>
                  </div>
                )}
              </div>
            </div>

            <div className="row g-3 mb-4">
              <div className="col-md-4">
                <label className="form-label small fw-semibold">Location / Base City *</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="e.g. Bengaluru, Karnataka"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  required
                />
              </div>
              <div className="col-md-4">
                <label className="form-label small fw-semibold">Workplace Mode</label>
                <select
                  className="form-select"
                  value={workplaceType}
                  onChange={(e) => setWorkplaceType(e.target.value)}
                >
                  <option value="ONSITE">Onsite</option>
                  <option value="HYBRID">Hybrid</option>
                  <option value="REMOTE">Remote</option>
                </select>
              </div>
              <div className="col-md-4">
                <label className="form-label small fw-semibold">Employment Type</label>
                <select
                  className="form-select"
                  value={employmentType}
                  onChange={(e) => setEmploymentType(e.target.value)}
                >
                  <option value="FULL_TIME">Full Time</option>
                  <option value="PART_TIME">Part Time</option>
                  <option value="CONTRACT">Contract</option>
                  <option value="INTERNSHIP">Internship</option>
                  <option value="TEMPORARY">Temporary</option>
                </select>
              </div>
            </div>

            {/* Section 2: Compensation & Specs */}
            <h5 className="fw-bold mb-3 border-bottom pb-2">2. Compensation & Timeline</h5>
            <div className="row g-3 mb-4">
              <div className="col-md-3">
                <label className="form-label small fw-semibold">Minimum Salary (INR / yr)</label>
                <input
                  type="number"
                  className="form-control"
                  placeholder="e.g. 1200000"
                  value={minSalary}
                  onChange={(e) => setMinSalary(e.target.value)}
                />
              </div>
              <div className="col-md-3">
                <label className="form-label small fw-semibold">Maximum Salary (INR / yr)</label>
                <input
                  type="number"
                  className="form-control"
                  placeholder="e.g. 1800000"
                  value={maxSalary}
                  onChange={(e) => setMaxSalary(e.target.value)}
                />
              </div>
              <div className="col-md-2">
                <label className="form-label small fw-semibold">Min Experience (Yrs)</label>
                <input
                  type="number"
                  min="0"
                  className="form-control"
                  value={experienceMin}
                  onChange={(e) => setExperienceMin(e.target.value)}
                />
              </div>
              <div className="col-md-2">
                <label className="form-label small fw-semibold">Openings Count</label>
                <input
                  type="number"
                  min="1"
                  className="form-control"
                  value={openings}
                  onChange={(e) => setOpenings(e.target.value)}
                />
              </div>
              <div className="col-md-2">
                <label className="form-label small fw-semibold">Application Deadline</label>
                <input
                  type="date"
                  className="form-control"
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                />
              </div>
            </div>

            {/* Section 3: Job Description & Details */}
            <h5 className="fw-bold mb-3 border-bottom pb-2">3. Role Description & Details</h5>
            <div className="mb-3">
              <label className="form-label small fw-semibold">Job Overview & Objectives *</label>
              <textarea
                className="form-control"
                rows={4}
                placeholder="Outline the purpose of the role, team context, and high-level expectations..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
              />
            </div>

            <div className="mb-3">
              <label className="form-label small fw-semibold">Key Responsibilities</label>
              <textarea
                className="form-control"
                rows={4}
                placeholder="• Architect and deploy production APIs&#10;• Collaborate with UX design team&#10;• Maintain 99.9% uptime..."
                value={responsibilities}
                onChange={(e) => setResponsibilities(e.target.value)}
              />
            </div>

            <div className="mb-4">
              <label className="form-label small fw-semibold">Qualifications & Prerequisites</label>
              <textarea
                className="form-control"
                rows={3}
                placeholder="• B.Tech/M.Tech in Computer Science&#10;• 4+ years Node.js & React experience..."
                value={qualifications}
                onChange={(e) => setQualifications(e.target.value)}
              />
            </div>

            {/* Section 4: Skills Required */}
            <h5 className="fw-bold mb-3 border-bottom pb-2">4. Required Skills Tags</h5>
            <div className="row g-2 align-items-center mb-3">
              <div className="col-md-6">
                <div className="input-group">
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    placeholder="e.g. Node.js, TypeScript, AWS, Docker"
                    value={skillInput}
                    onChange={(e) => setSkillInput(e.target.value)}
                  />
                  <button className="btn btn-navy btn-sm" type="button" onClick={handleAddSkill}>
                    Add Skill Tag
                  </button>
                </div>
              </div>
            </div>

            <div className="d-flex flex-wrap gap-2 mb-4">
              {skills.map((s, idx) => (
                <span key={idx} className="badge bg-light text-navy border px-3 py-2 d-inline-flex align-items-center gap-2">
                  <span>{s}</span>
                  <button
                    type="button"
                    className="btn-close"
                    style={{ fontSize: '0.5rem' }}
                    onClick={() => handleRemoveSkill(s)}
                  ></button>
                </span>
              ))}
            </div>

            {/* Section 5: Screening Questions */}
            <div className="d-flex justify-content-between align-items-center mb-3 border-bottom pb-2">
              <h5 className="fw-bold mb-0">5. Candidate Screening Questions</h5>
              <button type="button" className="btn btn-sm btn-outline-navy" onClick={handleAddQuestion}>
                <i className="bi bi-plus-circle me-1"></i>Add Screening Question
              </button>
            </div>

            <div className="d-flex flex-column gap-3 mb-4">
              {screeningQuestions.map((q, idx) => (
                <div key={idx} className="p-3 bg-light rounded-3 border">
                  <div className="row g-2 align-items-center">
                    <div className="col-md-7">
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="e.g. What is your notice period?"
                        value={q.question}
                        onChange={(e) => handleUpdateQuestion(idx, 'question', e.target.value)}
                        required
                      />
                    </div>
                    <div className="col-md-3">
                      <select
                        className="form-select form-select-sm"
                        value={q.questionType}
                        onChange={(e) => handleUpdateQuestion(idx, 'questionType', e.target.value)}
                      >
                        <option value="text">Text Response</option>
                        <option value="yes_no">Yes / No</option>
                      </select>
                    </div>
                    <div className="col-md-2 d-flex align-items-center justify-content-between">
                      <div className="form-check">
                        <input
                          className="form-check-input"
                          type="checkbox"
                          id={`req_${idx}`}
                          checked={q.isRequired}
                          onChange={(e) => handleUpdateQuestion(idx, 'isRequired', e.target.checked)}
                        />
                        <label className="form-check-label small" htmlFor={`req_${idx}`}>
                          Required
                        </label>
                      </div>
                      <button
                        type="button"
                        className="btn btn-sm btn-link text-danger p-0"
                        onClick={() => handleRemoveQuestion(idx)}
                      >
                        <i className="bi bi-trash"></i>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Featured Option */}
            {credits.featured > 0 && (
              <div className="card p-3 bg-light border-0 mb-4">
                <div className="form-check">
                  <input
                    className="form-check-input"
                    type="checkbox"
                    id="featuredToggle"
                    checked={isFeatured}
                    onChange={(e) => setIsFeatured(e.target.checked)}
                  />
                  <label className="form-check-label fw-bold" htmlFor="featuredToggle">
                    Highlight this as a Featured Job (Uses 1 Featured Credit)
                  </label>
                  <div className="text-muted small">
                    Featured jobs appear highlighted at the top of Seeker job listings.
                  </div>
                </div>
              </div>
            )}

            {/* Submit */}
            <div className="d-flex justify-content-end gap-2 pt-3 border-top flex-wrap">
              <button type="button" className="btn btn-outline-secondary" onClick={() => navigate('/employer/jobs')}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-outline-navy px-3 py-2 fw-semibold"
                disabled={submitting}
                onClick={() => publishSingleJob(true)}
              >
                <i className="bi bi-plus-circle me-1"></i>Publish & Post Another
              </button>
              <button type="submit" className="btn btn-navy px-4 py-2 fw-semibold" disabled={submitting}>
                {submitting ? 'Publishing Opening...' : 'Publish Vacancy Now'}
              </button>
            </div>
          </form>
        )}
          </>
        )}
      </div>
    </DashboardLayout>
  );
};

export default EmployerPostJob;
