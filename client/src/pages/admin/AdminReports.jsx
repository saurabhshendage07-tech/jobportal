import React, { useState, useEffect } from 'react';
import DashboardLayout from '../../components/common/DashboardLayout';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { adminNavItems } from '../../data/adminNavItems';

const AdminReports = () => {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);

  const { success, error } = useToast();

  const fetchReports = async () => {
    try {
      const res = await api.get('/admin/reports');
      if (res.success) setReports(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, []);

  const handleResolve = async (id, action) => {
    try {
      const res = await api.put(`/admin/reports/${id}/resolve`, {
        status: action === 'FLAG_JOB' ? 'RESOLVED_FLAGGED' : 'DISMISSED',
        action,
      });

      if (res.success) {
        success('Complaint resolved.');
        fetchReports();
      }
    } catch (err) {
      error('Failed to resolve complaint.');
    }
  };

  return (
    <DashboardLayout title="Reported Jobs & Quality Moderation" navItems={adminNavItems}>
      <div className="card p-4 border-0 shadow-sm">
        <div className="mb-4">
          <h5 className="fw-bold mb-1">Candidate Fraud & Quality Reports</h5>
          <p className="text-muted small mb-0">Review complaints flagged by job seekers against misleading or suspicious vacancies.</p>
        </div>

        {loading ? (
          <div className="text-center py-5">
            <div className="spinner-border text-primary" role="status"></div>
          </div>
        ) : reports.length === 0 ? (
          <div className="text-center py-5 text-muted">
            <i className="bi bi-shield-check fs-1 mb-2 d-block text-success"></i>
            <h6>No active complaints</h6>
            <p className="small">All job postings meet verified platform standards.</p>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr style={{ fontSize: '0.85rem' }}>
                  <th>Reported Job Title</th>
                  <th>Company</th>
                  <th>Flagged Reason</th>
                  <th>Details</th>
                  <th>Report Status</th>
                  <th className="text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {reports.map((rep) => (
                  <tr key={rep.id}>
                    <td>
                      <div className="fw-bold text-main">{rep.job?.title}</div>
                      <small className="text-muted">Job ID #{rep.jobId}</small>
                    </td>
                    <td>{rep.job?.companyName}</td>
                    <td>
                      <span className="badge bg-danger">{rep.reason}</span>
                    </td>
                    <td>
                      <small className="text-muted">{rep.details || 'No details provided'}</small>
                    </td>
                    <td>
                      <span className={`badge ${rep.status === 'PENDING' ? 'badge-soft-warning' : 'badge-soft-secondary'}`}>
                        {rep.status}
                      </span>
                    </td>
                    <td className="text-end">
                      <div className="d-flex justify-content-end gap-2">
                        {rep.status === 'PENDING' && (
                          <>
                            <button
                              className="btn btn-sm btn-outline-danger"
                              onClick={() => handleResolve(rep.id, 'FLAG_JOB')}
                              title="Flag Job as Suspicious"
                            >
                              Flag Job
                            </button>
                            <button
                              className="btn btn-sm btn-outline-secondary"
                              onClick={() => handleResolve(rep.id, 'DISMISS')}
                              title="Dismiss Report"
                            >
                              Dismiss
                            </button>
                          </>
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
    </DashboardLayout>
  );
};

export default AdminReports;
