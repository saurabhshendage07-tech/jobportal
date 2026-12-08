import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import DashboardLayout from '../../components/common/DashboardLayout';
import { ConfirmationModal } from '../../components/common/ConfirmationModal';
import api from '../../services/api';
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

const EmployerJobs = () => {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [closeJobId, setCloseJobId] = useState(null);
  const [closing, setClosing] = useState(false);

  const { success, error } = useToast();

  const fetchJobs = async () => {
    try {
      const endpoint = statusFilter ? `/employer/jobs?status=${statusFilter}` : '/employer/jobs';
      const res = await api.get(endpoint);
      if (res.success) {
        setJobs(res.data);
      }
    } catch (err) {
      console.error('Error fetching jobs:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchJobs();
  }, [statusFilter]);

  const handleCloseJobConfirm = async () => {
    if (!closeJobId) return;
    setClosing(true);
    try {
      const res = await api.delete(`/employer/jobs/${closeJobId}`);
      if (res.success) {
        success('Job listing closed.');
        setCloseJobId(null);
        fetchJobs();
      }
    } catch (err) {
      error('Failed to close job.');
    } finally {
      setClosing(false);
    }
  };

  return (
    <DashboardLayout title="Manage Job Postings" navItems={employerNavItems}>
      <div className="card p-4 border-0 shadow-sm">
        <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-2">
          <div>
            <h5 className="fw-bold mb-1">Company Job Listings</h5>
            <p className="text-muted small mb-0">Review views, applicants, and statuses of your published openings.</p>
          </div>

          <div className="d-flex align-items-center gap-2">
            <select
              className="form-select form-select-sm"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              style={{ width: '150px' }}
            >
              <option value="">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="EXPIRED">Expired / Closed</option>
              <option value="PENDING">Pending</option>
            </select>
            <Link to="/employer/post-job" className="btn btn-navy btn-sm flex-shrink-0">
              <i className="bi bi-plus-circle me-1"></i>New Job
            </Link>
          </div>
        </div>

        {loading ? (
          <div className="text-center py-5">
            <div className="spinner-border text-primary" role="status"></div>
          </div>
        ) : jobs.length === 0 ? (
          <div className="text-center py-5 text-muted">
            <i className="bi bi-briefcase fs-1 mb-2 d-block"></i>
            <h6>No jobs found</h6>
            <p className="small mb-3">Publish a new opening to start receiving pre-screened applications.</p>
            <Link to="/employer/post-job" className="btn btn-navy btn-sm">
              Post a Vacancy
            </Link>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr style={{ fontSize: '0.85rem' }}>
                  <th>Job Title & Category</th>
                  <th>Location & Workplace</th>
                  <th>Salary Range</th>
                  <th>Views</th>
                  <th>Applicants</th>
                  <th>Status</th>
                  <th className="text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {jobs.map((job) => (
                  <tr key={job.id}>
                    <td>
                      <div className="fw-bold text-main d-flex align-items-center gap-2">
                        {job.title}
                        {job.isFeatured && <span className="badge bg-warning text-dark" style={{ fontSize: '0.65rem' }}>Featured</span>}
                      </div>
                      <small className="text-muted">{job.category?.name}</small>
                    </td>
                    <td>
                      <div><small className="fw-semibold">{job.location}</small></div>
                      <small className="text-muted">{job.workplaceType} • {job.employmentType.replace('_', ' ')}</small>
                    </td>
                    <td>
                      <small className="text-success fw-bold">
                        {job.minSalary ? `₹${(job.minSalary / 100000).toFixed(1)}L - ₹${(job.maxSalary / 100000).toFixed(1)}L` : 'Competitive'}
                      </small>
                    </td>
                    <td>
                      <small className="text-muted">{job.viewsCount}</small>
                    </td>
                    <td>
                      <Link to={`/employer/applicants?jobId=${job.id}`} className="badge bg-primary text-decoration-none">
                        {job._count?.applications || 0} Applicants
                      </Link>
                    </td>
                    <td>
                      <span className={`badge ${job.status === 'ACTIVE' ? 'badge-soft-success' : 'badge-soft-secondary'}`}>
                        {job.status}
                      </span>
                    </td>
                    <td className="text-end">
                      <div className="d-flex justify-content-end gap-2">
                        <Link to={`/jobs/${job.id}`} className="btn btn-sm btn-outline-secondary" title="View Public Listing">
                          <i className="bi bi-box-arrow-up-right"></i>
                        </Link>
                        <Link to={`/employer/applicants?jobId=${job.id}`} className="btn btn-sm btn-outline-primary" title="View Candidates">
                          <i className="bi bi-people"></i>
                        </Link>
                        {job.status === 'ACTIVE' && (
                          <button
                            className="btn btn-sm btn-outline-danger"
                            onClick={() => setCloseJobId(job.id)}
                            title="Close Listing"
                          >
                            <i className="bi bi-dash-circle"></i>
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

      <ConfirmationModal
        show={Boolean(closeJobId)}
        title="Close this Job Listing?"
        message="This will mark the job as expired. Candidates will no longer be able to submit new applications."
        confirmText="Yes, Close Job"
        confirmVariant="danger"
        loading={closing}
        onConfirm={handleCloseJobConfirm}
        onCancel={() => setCloseJobId(null)}
      />
    </DashboardLayout>
  );
};

export default EmployerJobs;
