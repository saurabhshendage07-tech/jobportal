import React, { useState, useEffect } from 'react';
import DashboardLayout from '../../components/common/DashboardLayout';
import api from '../../services/api';
import { subscribeToPlans } from '../../services/firebaseApi';
import { useToast } from '../../context/ToastContext';
import { adminNavItems } from '../../data/adminNavItems';

const INITIAL_PLAN_FORM = {
  name: '',
  code: 'CUSTOM',
  price: 499,
  jobPostingLimit: 1,
  employeeLimit: 3,
  featuredJobs: 0,
  isPopular: false,
  isActive: true,
  featuresText: '',
};

const AdminPlans = () => {
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalMode, setModalMode] = useState(null); // null | 'create' | 'edit'
  const [editingPlan, setEditingPlan] = useState(null);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [customFeaturesEdited, setCustomFeaturesEdited] = useState(false);
  const [form, setForm] = useState(INITIAL_PLAN_FORM);

  const { success, error, warning } = useToast();

  const fetchPlans = async () => {
    try {
      const res = await api.get('/admin/plans');
      if (res.success) setPlans(res.plans || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPlans();
    const unsubscribe = subscribeToPlans({ includeInactive: true }, (livePlans) => {
      setPlans(livePlans);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const openCreate = () => {
    setEditingPlan(null);
    setCustomFeaturesEdited(false);
    setForm(INITIAL_PLAN_FORM);
    setModalMode('create');
  };

  const openEdit = (plan) => {
    const featArray = Array.isArray(plan.features) ? plan.features : [];
    setEditingPlan(plan);
    setCustomFeaturesEdited(false);
    setForm({
      name: plan.name || '',
      code: plan.code || 'CUSTOM',
      price: Number(plan.price) || 0,
      jobPostingLimit: Number(plan.jobPostingLimit) || 1,
      employeeLimit: Number(plan.employeeLimit ?? 3) || 0,
      featuredJobs: Number(plan.featuredJobs) || 0,
      isPopular: Boolean(plan.isPopular),
      isActive: plan.isActive !== false,
      featuresText: featArray.join('\n'),
    });
    setModalMode('edit');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      warning('Plan display name is required.');
      return;
    }

    const customFeatures = customFeaturesEdited
      ? form.featuresText
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean)
      : [];

    const payload = {
      name: form.name.trim(),
      code: (form.code || 'CUSTOM').trim().toUpperCase(),
      price: Math.max(0, parseInt(form.price, 10) || 0),
      jobPostingLimit: Math.max(1, parseInt(form.jobPostingLimit, 10) || 1),
      employeeLimit: Math.max(0, parseInt(form.employeeLimit, 10) || 0),
      featuredJobs: Math.max(0, parseInt(form.featuredJobs, 10) || 0),
      isPopular: Boolean(form.isPopular),
      isActive: Boolean(form.isActive),
      features: customFeatures,
    };

    setSaving(true);
    try {
      const res =
        modalMode === 'create'
          ? await api.post('/admin/plans', payload)
          : await api.put(`/admin/plans/${editingPlan.id}`, payload);

      if (res.success) {
        success(res.message || 'Plan saved successfully.');
        setModalMode(null);
        setEditingPlan(null);
        fetchPlans();
      }
    } catch (err) {
      error(err.data?.message || err.message || 'Failed to save plan.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (plan) => {
    try {
      const res = await api.put(`/admin/plans/${plan.id}`, {
        ...plan,
        isActive: plan.isActive === false,
      });
      if (res.success) {
        success(`${plan.name} is now ${plan.isActive === false ? 'Active' : 'Hidden'}.`);
        fetchPlans();
      }
    } catch (err) {
      error('Failed to update plan status.');
    }
  };

  const handleDeletePlan = async (plan) => {
    try {
      const res = await api.delete(`/admin/plans/${plan.id}`);
      if (res.success) {
        success(`${plan.name} removed.`);
        setConfirmDeleteId(null);
        fetchPlans();
      }
    } catch (err) {
      error('Failed to delete plan.');
    }
  };

  return (
    <DashboardLayout title="Job Posting & Staff Plans Configuration" navItems={adminNavItems}>
      <div className="card p-4 border-0 shadow-sm">
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-4">
          <div>
            <h5 className="fw-bold mb-1">Employer Plans &amp; Quota Limits</h5>
            <p className="text-muted small mb-0">
              Create, customize, or update job posting limits, employee add quotas, and pricing (INR) shown to employers.
            </p>
          </div>
          <button type="button" className="btn btn-navy btn-sm" onClick={openCreate}>
            <i className="bi bi-plus-circle me-1"></i>Add New Plan
          </button>
        </div>

        {loading ? (
          <div className="text-center py-5">
            <div className="spinner-border text-primary" role="status"></div>
          </div>
        ) : plans.length === 0 ? (
          <div className="text-center py-5 text-muted">
            <p className="mb-3">No plans configured yet.</p>
            <button type="button" className="btn btn-navy btn-sm" onClick={openCreate}>
              Create First Plan
            </button>
          </div>
        ) : (
          <div className="row g-4">
            {plans.map((p) => (
              <div key={p.id} className="col-lg-3 col-md-6">
                <div
                  className={`card p-4 h-100 border d-flex flex-column ${
                    p.isActive === false ? 'opacity-75 bg-light' : ''
                  } ${p.isPopular ? 'border-primary shadow-sm' : ''}`}
                  style={{ borderRadius: '16px' }}
                >
                  <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                    <div>
                      <h5 className="fw-bold mb-1">{p.name}</h5>
                      <span className="badge bg-light text-navy border">{p.code}</span>
                      {p.isPopular && (
                        <span className="badge bg-primary ms-1" style={{ fontSize: '0.68rem' }}>
                          Popular
                        </span>
                      )}
                    </div>
                    <span className={`badge ${p.isActive !== false ? 'badge-soft-success' : 'badge-soft-danger'}`}>
                      {p.isActive !== false ? 'Active' : 'Hidden'}
                    </span>
                  </div>

                  <div className="d-flex align-items-baseline gap-1 my-3">
                    <span className="fs-2 fw-extrabold text-navy">
                      {p.price === 0 ? 'Free' : `₹${(p.price || 0).toLocaleString('en-IN')}`}
                    </span>
                  </div>

                  <div className="d-flex flex-column gap-2 small text-muted mb-4 flex-grow-1">
                    <div>
                      <i className="bi bi-briefcase me-2 text-primary"></i>
                      <strong>{p.jobPostingLimit}</strong> Job Post{p.jobPostingLimit === 1 ? '' : 's'}
                    </div>
                    <div>
                      <i className="bi bi-people-fill me-2 text-success"></i>
                      <strong>{p.employeeLimit ?? 3}</strong> Employee Add Limit
                    </div>
                    <div>
                      <i className="bi bi-star-fill me-2 text-warning"></i>
                      <strong>{p.featuredJobs}</strong> Featured Post{p.featuredJobs === 1 ? '' : 's'}
                    </div>
                  </div>

                  <div className="d-flex flex-column gap-2">
                    <button className="btn btn-outline-navy btn-sm w-100" onClick={() => openEdit(p)}>
                      <i className="bi bi-pencil me-1"></i>Edit Plan
                    </button>
                    <div className="d-flex gap-2">
                      <button
                        type="button"
                        className="btn btn-outline-secondary btn-sm flex-grow-1"
                        onClick={() => handleToggleActive(p)}
                      >
                        {p.isActive !== false ? 'Hide' : 'Enable'}
                      </button>
                      {confirmDeleteId === p.id ? (
                        <button
                          type="button"
                          className="btn btn-danger btn-sm flex-grow-1"
                          onClick={() => handleDeletePlan(p)}
                        >
                          Confirm
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-outline-danger btn-sm"
                          onClick={() => setConfirmDeleteId(p.id)}
                          title="Delete plan"
                        >
                          <i className="bi bi-trash"></i>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create / Edit Modal */}
      {modalMode && (
        <div className="modal show d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1060 }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content border-0 shadow-lg" style={{ borderRadius: '16px' }}>
              <div className="modal-header border-bottom px-4 py-3">
                <h5 className="modal-title fw-bold">
                  {modalMode === 'create' ? 'Create Employer Plan' : `Edit Plan: ${editingPlan?.name}`}
                </h5>
                <button type="button" className="btn-close" onClick={() => setModalMode(null)}></button>
              </div>

              <form onSubmit={handleSubmit}>
                <div className="modal-body p-4">
                  <div className="row g-2 mb-3">
                    <div className="col-8">
                      <label className="form-label small fw-semibold">Plan Display Name *</label>
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="e.g. Starter Plan"
                        value={form.name}
                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                        required
                      />
                    </div>
                    <div className="col-4">
                      <label className="form-label small fw-semibold">Plan Code *</label>
                      <input
                        type="text"
                        className="form-control form-control-sm text-uppercase"
                        placeholder="STARTER"
                        value={form.code}
                        onChange={(e) => setForm({ ...form, code: e.target.value })}
                        required
                      />
                    </div>
                  </div>

                  <div className="mb-3">
                    <label className="form-label small fw-semibold">Price (INR) *</label>
                    <input
                      type="number"
                      min="0"
                      className="form-control form-control-sm"
                      value={form.price}
                      onChange={(e) => setForm({ ...form, price: e.target.value })}
                      required
                    />
                  </div>

                  <div className="row g-2 mb-3">
                    <div className="col-4">
                      <label className="form-label small fw-semibold text-primary">Job Posts *</label>
                      <input
                        type="number"
                        min="1"
                        className="form-control form-control-sm"
                        value={form.jobPostingLimit}
                        onChange={(e) => setForm({ ...form, jobPostingLimit: e.target.value })}
                        required
                      />
                    </div>
                    <div className="col-4">
                      <label className="form-label small fw-semibold text-success">Employee Add *</label>
                      <input
                        type="number"
                        min="0"
                        className="form-control form-control-sm"
                        value={form.employeeLimit}
                        onChange={(e) => setForm({ ...form, employeeLimit: e.target.value })}
                        required
                      />
                    </div>
                    <div className="col-4">
                      <label className="form-label small fw-semibold">Featured Jobs</label>
                      <input
                        type="number"
                        min="0"
                        className="form-control form-control-sm"
                        value={form.featuredJobs}
                        onChange={(e) => setForm({ ...form, featuredJobs: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="mb-3">
                    <label className="form-label small fw-semibold">
                      Plan Features <span className="text-muted fw-normal">(one per line, optional)</span>
                    </label>
                    <textarea
                      className="form-control form-control-sm"
                      rows={3}
                      placeholder="Leave untouched to auto-sync with Job Posts & Employee Limit"
                      value={form.featuresText}
                      onChange={(e) => {
                        setCustomFeaturesEdited(true);
                        setForm({ ...form, featuresText: e.target.value });
                      }}
                    />
                  </div>

                  <div className="d-flex gap-4">
                    <div className="form-check">
                      <input
                        className="form-check-input"
                        type="checkbox"
                        id="planIsActive"
                        checked={form.isActive}
                        onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                      />
                      <label className="form-check-label small" htmlFor="planIsActive">
                        Active &amp; Visible to Employers
                      </label>
                    </div>
                    <div className="form-check">
                      <input
                        className="form-check-input"
                        type="checkbox"
                        id="planIsPopular"
                        checked={form.isPopular}
                        onChange={(e) => setForm({ ...form, isPopular: e.target.checked })}
                      />
                      <label className="form-check-label small" htmlFor="planIsPopular">
                        Highlight as Popular
                      </label>
                    </div>
                  </div>
                </div>

                <div className="modal-footer border-top px-4 py-3">
                  <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setModalMode(null)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-navy btn-sm" disabled={saving}>
                    {saving ? 'Saving...' : modalMode === 'create' ? 'Create Plan' : 'Save Changes'}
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

export default AdminPlans;
