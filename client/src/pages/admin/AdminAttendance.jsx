import React, { useState, useEffect } from 'react';
import DashboardLayout from '../../components/common/DashboardLayout';
import api from '../../services/api';

const adminNavItems = [
  { to: '/admin', end: true, label: 'Platform Analytics', icon: 'bi-speedometer2' },
  { to: '/admin/users', label: 'User Directory', icon: 'bi-people' },
  { to: '/admin/employers', label: 'Employer Verifications', icon: 'bi-patch-check' },
  { to: '/admin/jobs', label: 'Job Moderation', icon: 'bi-briefcase' },
  { to: '/admin/categories', label: 'Job Categories', icon: 'bi-tags' },
  { to: '/admin/plans', label: 'Pricing & Plans', icon: 'bi-cash-coin' },
  { to: '/admin/payments', label: 'Transactions & Invoices', icon: 'bi-receipt' },
  { to: '/admin/cms', label: 'Homepage CMS Media', icon: 'bi-sliders' },
  { to: '/admin/reports', label: 'Reported Jobs', icon: 'bi-flag' },
  { to: '/admin/attendance', label: 'Attendance Audit', icon: 'bi-clock-history' },
];

const AdminAttendance = () => {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/admin/attendance')
      .then((res) => {
        if (res.success) setRecords(res.data);
      })
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, []);

  return (
    <DashboardLayout title="Cross-Organization Attendance Audit" navItems={adminNavItems}>
      <div className="card p-4 border-0 shadow-sm">
        <div className="mb-4">
          <h5 className="fw-bold mb-1">Workforce Presence & Correction Audits</h5>
          <p className="text-muted small mb-0">System-wide log of biometric face sessions, manual manager entries, and compliance corrections.</p>
        </div>

        {loading ? (
          <div className="text-center py-5">
            <div className="spinner-border text-primary" role="status"></div>
          </div>
        ) : records.length === 0 ? (
          <div className="text-center py-5 text-muted">
            <i className="bi bi-clock-history fs-1 mb-2 d-block"></i>
            <h6>No attendance records found across organizations</h6>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr style={{ fontSize: '0.85rem' }}>
                  <th>Employer Company</th>
                  <th>Employee Name</th>
                  <th>Code</th>
                  <th>Date</th>
                  <th>Check In</th>
                  <th>Method</th>
                  <th>Status</th>
                  <th>Corrections</th>
                </tr>
              </thead>
              <tbody>
                {records.map((rec) => (
                  <tr key={rec.id}>
                    <td>
                      <strong className="text-navy">{rec.employee?.employer?.companyName}</strong>
                    </td>
                    <td>
                      <div className="fw-bold text-main">{rec.employee?.fullName}</div>
                      <small className="text-muted">{rec.employee?.department || 'Staff'}</small>
                    </td>
                    <td>
                      <span className="badge bg-light text-navy border">{rec.employee?.employeeCode}</span>
                    </td>
                    <td>
                      <small className="text-muted">{new Date(rec.date).toLocaleDateString()}</small>
                    </td>
                    <td>
                      {rec.checkInTime ? (
                        <small className="text-success fw-bold">
                          {new Date(rec.checkInTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </small>
                      ) : (
                        <span className="text-muted">-</span>
                      )}
                    </td>
                    <td>
                      <span className="badge badge-soft-secondary font-monospace" style={{ fontSize: '0.75rem' }}>
                        {rec.method}
                      </span>
                    </td>
                    <td>
                      <span className={`badge ${rec.status === 'PRESENT' ? 'bg-success' : 'bg-warning text-dark'}`}>
                        {rec.status}
                      </span>
                    </td>
                    <td>
                      {rec.corrections && rec.corrections.length > 0 ? (
                        <span className="badge bg-info text-dark" title={rec.corrections[0].reason}>
                          {rec.corrections.length} Audit Note
                        </span>
                      ) : (
                        <span className="text-muted small">None</span>
                      )}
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

export default AdminAttendance;
