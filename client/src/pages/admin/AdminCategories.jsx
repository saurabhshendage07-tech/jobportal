import React, { useState, useEffect } from 'react';
import DashboardLayout from '../../components/common/DashboardLayout';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { adminNavItems } from '../../data/adminNavItems';

const AdminCategories = () => {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingCat, setEditingCat] = useState(null);
  const [form, setForm] = useState({ name: '', slug: '', icon: 'bi-briefcase', description: '' });

  const { success, error, warning } = useToast();

  const fetchCategories = async () => {
    try {
      const res = await api.get('/jobs/categories');
      if (res.success) setCategories(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCategories();
  }, []);

  const openCreateModal = () => {
    setEditingCat(null);
    setForm({ name: '', slug: '', icon: 'bi-briefcase', description: '' });
    setShowModal(true);
  };

  const openEditModal = (cat) => {
    setEditingCat(cat);
    setForm({ name: cat.name, slug: cat.slug, icon: cat.icon || 'bi-briefcase', description: cat.description || '' });
    setShowModal(true);
  };

  const handleNameChange = (val) => {
    setForm((prev) => ({
      ...prev,
      name: val,
      slug: editingCat ? prev.slug : val.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, ''),
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name || !form.slug) {
      warning('Name and slug are required.');
      return;
    }

    try {
      if (editingCat) {
        const res = await api.put(`/admin/categories/${editingCat.id}`, form);
        if (res.success) success('Category updated.');
      } else {
        const res = await api.post('/admin/categories', form);
        if (res.success) success('Category created.');
      }
      setShowModal(false);
      fetchCategories();
    } catch (err) {
      error(err.data?.message || 'Failed to save category.');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this category?')) return;
    try {
      const res = await api.delete(`/admin/categories/${id}`);
      if (res.success) {
        success('Category deleted.');
        fetchCategories();
      }
    } catch (err) {
      error(err.data?.message || 'Failed to delete category.');
    }
  };

  return (
    <DashboardLayout title="Job Categories Directory" navItems={adminNavItems}>
      <div className="card p-4 border-0 shadow-sm">
        <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-2">
          <div>
            <h5 className="fw-bold mb-1">Industry Job Categories</h5>
            <p className="text-muted small mb-0">Organize job postings and homepage taxonomy.</p>
          </div>
          <button className="btn btn-navy btn-sm" onClick={openCreateModal}>
            <i className="bi bi-plus-circle me-1"></i>Add Category
          </button>
        </div>

        {loading ? (
          <div className="text-center py-5">
            <div className="spinner-border text-primary" role="status"></div>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr style={{ fontSize: '0.85rem' }}>
                  <th>Category Name</th>
                  <th>Slug Identifier</th>
                  <th>Icon</th>
                  <th>Active Jobs</th>
                  <th>Description</th>
                  <th className="text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {categories.map((cat) => (
                  <tr key={cat.id}>
                    <td>
                      <div className="fw-bold text-main">{cat.name}</div>
                    </td>
                    <td>
                      <span className="badge bg-light text-muted font-monospace">{cat.slug}</span>
                    </td>
                    <td>
                      <i className={`bi ${cat.icon || 'bi-briefcase'} fs-5 text-primary`}></i>
                    </td>
                    <td>
                      <span className="badge badge-soft-primary">{cat.jobCount || 0} Jobs</span>
                    </td>
                    <td>
                      <small className="text-muted">{cat.description || '-'}</small>
                    </td>
                    <td className="text-end">
                      <div className="d-flex justify-content-end gap-2">
                        <button className="btn btn-sm btn-outline-secondary" onClick={() => openEditModal(cat)}>
                          <i className="bi bi-pencil"></i>
                        </button>
                        <button className="btn btn-sm btn-outline-danger" onClick={() => handleDelete(cat.id)}>
                          <i className="bi bi-trash"></i>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Category Modal */}
      {showModal && (
        <div className="modal show d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1060 }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content border-0 shadow-lg" style={{ borderRadius: '16px' }}>
              <div className="modal-header border-bottom px-4 py-3">
                <h5 className="modal-title fw-bold">{editingCat ? 'Edit Category' : 'Create New Category'}</h5>
                <button type="button" className="btn-close" onClick={() => setShowModal(false)}></button>
              </div>

              <form onSubmit={handleSubmit}>
                <div className="modal-body p-4">
                  <div className="mb-3">
                    <label className="form-label small fw-semibold">Category Name *</label>
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      value={form.name}
                      onChange={(e) => handleNameChange(e.target.value)}
                      required
                    />
                  </div>

                  <div className="mb-3">
                    <label className="form-label small fw-semibold">URL Slug *</label>
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      value={form.slug}
                      onChange={(e) => setForm({ ...form, slug: e.target.value })}
                      required
                    />
                  </div>

                  <div className="mb-3">
                    <label className="form-label small fw-semibold">Bootstrap Icon Class</label>
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      placeholder="e.g. bi-code-slash"
                      value={form.icon}
                      onChange={(e) => setForm({ ...form, icon: e.target.value })}
                    />
                  </div>

                  <div className="mb-3">
                    <label className="form-label small fw-semibold">Description</label>
                    <textarea
                      className="form-control form-control-sm"
                      rows={2}
                      value={form.description}
                      onChange={(e) => setForm({ ...form, description: e.target.value })}
                    />
                  </div>
                </div>

                <div className="modal-footer border-top px-4 py-3">
                  <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setShowModal(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-navy btn-sm">
                    Save Category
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

export default AdminCategories;
