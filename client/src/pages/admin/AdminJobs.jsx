import React, { useState, useEffect } from 'react';
import DashboardLayout from '../../components/common/DashboardLayout';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { adminNavItems } from '../../data/adminNavItems';

const AdminJobs = () => {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });

  const { success, error } = useToast();

  const fetchJobs = async () => {
    setLoading(true);
    try {
      const q = new URLSearchParams();
      if (statusFilter) q.set('status', statusFilter);
      if (search) q.set('q', search);
      q.set('page', page.toString());
      q.set('limit', '12');

      const res = await api.get(`/admin/jobs?${q.toString()}`);
      if (res.success) {
        setJobs(res.jobs);
        setPagination(res.pagination);
      }
    } catch (err) {
      console.error('Error fetching jobs:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchJobs();
  }, [statusFilter, page]);

  const handleUpdateStatus = async (jobId, newStatus) => {
    try {
      const res = await api.put(`/admin/jobs/${jobId}/moderation`, { status: newStatus });
      if (res.success) {
        success(`Job status updated to ${newStatus}.`);
        setJobs((prev) => prev.map((j) => (j.id === jobId ? { ...j, status: newStatus } : j)));
      }
    } catch (err) {
      error('Failed to update job status.');
    }
  };

  const handleToggleFeatured = async (jobId, currentFeatured) => {
    try {
      const res = await api.put(`/admin/jobs/${jobId}/moderation`, { isFeatured: !currentFeatured });
      if (res.success) {
        success(`Job featured status set to ${!currentFeatured}.`);
        setJobs((prev) => prev.map((j) => (j.id === jobId ? { ...j, isFeatured: !currentFeatured } : j)));
      }
    } catch (err) {
      error('Failed to toggle featured status.');
    }
  };

  return (
    <DashboardLayout title="Job Moderation & Compliance" navItems={adminNavItems}>
      <div className="card p-4 border-0 shadow-sm">
        <div className="row g-3 align-items-center mb-4">
          <div className="col-md-4">
            <select
              className="form-select form-select-sm"
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
            >
              <option value="">All Job Moderation States</option>
              <option value="ACTIVE">Active</option>
              <option value="PENDING">Pending Review</option>
              <option value="FLAGGED">Flagged / Suspicious</option>
              <option value="REJECTED">Rejected</option>
              <option value="EXPIRED">Expired</option>
            </select>
          </div>

          <div className="col-md-8">
            <form onSubmit={(e) => { e.preventDefault(); setPage(1); fetchJobs(); }} className="input-group input-group-sm">
              <input
                type="text"
                className="form-control"
                placeholder="Search by job title or employer name..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <button className="btn btn-navy" type="submit">Search</button>
            </form>
          </div>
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
                  <th>Title & Employer</th>
                  <th>Category</th>
                  <th>Compensation</th>
                  <th>Reports</th>
                  <th>Moderation Status</th>
                  <th className="text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {jobs.map((job) => (
                  <tr key={job.id}>
                    <td>
                      <div className="fw-bold text-main d-flex align-items-center gap-1">
                        {job.title}
                        {job.isFeatured && <span className="badge bg-warning text-dark" style={{ fontSize: '0.65rem' }}>Featured</span>}
                      </div>
                      <small className="text-muted">{job.companyName}</small>
                    </td>

                    <td>
                      <small className="badge badge-soft-primary">{job.category?.name}</small>
                    </td>

                    <td>
                      <small className="text-success fw-bold">
                        {job.minSalary ? `₹${(job.minSalary / 100000).toFixed(1)}L - ₹${(job.maxSalary / 100000).toFixed(1)}L` : 'Competitive'}
                      </small>
                    </td>

                    <td>
                      {job._count?.reports > 0 ? (
                        <span className="badge bg-danger">{job._count.reports} Reports</span>
                      ) : (
                        <span className="badge bg-light text-muted">0</span>
                      )}
                    </td>

                    <td>
                      <select
                        className="form-select form-select-sm"
                        style={{ width: '130px', fontSize: '0.8rem' }}
                        value={job.status}
                        onChange={(e) => handleUpdateStatus(job.id, e.target.value)}
                      >
                        <option value="ACTIVE">ACTIVE</option>
                        <option value="PENDING">PENDING</option>
                        <option value="FLAGGED">FLAGGED</option>
                        <option value="REJECTED">REJECTED</option>
                        <option value="EXPIRED">EXPIRED</option>
                      </select>
                    </td>

                    <td className="text-end">
                      <div className="d-flex justify-content-end gap-1">
                        <button
                          className={`btn btn-sm ${job.isFeatured ? 'btn-warning text-dark' : 'btn-outline-secondary'}`}
                          style={{ fontSize: '0.75rem' }}
                          onClick={() => handleToggleFeatured(job.id, job.isFeatured)}
                          title="Toggle Featured Highlight"
                        >
                          <i className="bi bi-star-fill"></i>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {pagination.totalPages > 1 && (
          <div className="d-flex justify-content-center mt-4">
            <nav>
              <ul className="pagination pagination-sm">
                <li className={`page-item ${page <= 1 ? 'disabled' : ''}`}>
                  <button className="page-link" onClick={() => setPage((p) => p - 1)}>Prev</button>
                </li>
                {Array.from({ length: pagination.totalPages }).map((_, i) => (
                  <li key={i} className={`page-item ${page === i + 1 ? 'active' : ''}`}>
                    <button className="page-link" onClick={() => setPage(i + 1)}>{i + 1}</button>
                  </li>
                ))}
                <li className={`page-item ${page >= pagination.totalPages ? 'disabled' : ''}`}>
                  <button className="page-link" onClick={() => setPage((p) => p + 1)}>Next</button>
                </li>
              </ul>
            </nav>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default AdminJobs;
