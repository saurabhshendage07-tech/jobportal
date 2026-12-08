import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import DashboardLayout from '../../components/common/DashboardLayout';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';

const employerNavItems = [
  { to: '/employer', end: true, label: 'Overview', icon: 'bi-grid-1x2' },
  { to: '/employer/post-job', label: 'Post a New Vacancy', icon: 'bi-plus-circle' },
  { to: '/employer/jobs', label: 'Manage Jobs', icon: 'bi-briefcase' },
  { to: '/employer/applicants', label: 'Applicant Pipeline', icon: 'bi-people' },
  { to: '/employer/attendance', label: 'Employee Attendance', icon: 'bi-clock-history' },
  { to: '/employer/employees', label: 'Staff Directory', icon: 'bi-person-badge' },
  { to: '/employer/profile', label: 'Company Profile', icon: 'bi-building' },
];

const EmployerDashboard = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [recentApps, setRecentApps] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        const res = await api.get('/employer/dashboard');
        if (res.success) {
          setStats(res.stats);
          setRecentApps(res.recentApplications || []);
        }
      } catch (err) {
        console.error('Error fetching employer dashboard:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchDashboard();
  }, []);

  return (
    <DashboardLayout title="Employer Dashboard" navItems={employerNavItems}>
      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-primary" role="status"></div>
        </div>
      ) : (
        <div className="d-flex flex-column gap-4">
          {/* Welcome & Credit Banner */}
          <div className="card border-0 bg-navy text-white p-4" style={{ borderRadius: '16px' }}>
            <div className="row align-items-center g-3">
              <div className="col-lg-8">
                <div className="d-flex align-items-center gap-2 mb-2">
                  <span className="badge bg-primary text-uppercase" style={{ fontSize: '0.7rem' }}>
                    Employer Portal
                  </span>
                  {stats?.verificationStatus === 'APPROVED' ? (
                    <span className="badge bg-success small">
                      <i className="bi bi-patch-check-fill me-1"></i>Verified Business
                    </span>
                  ) : (
                    <span className="badge bg-warning text-dark small">
                      <i className="bi bi-hourglass me-1"></i>Verification Pending
                    </span>
                  )}
                </div>
                <h3 className="fw-bold mb-1 text-white">
                  {user?.employerProfile?.companyName || user?.fullName}
                </h3>
                <p className="opacity-90 mb-3 small">
                  Manage active recruitment campaigns, screen applicants with custom questionnaires, and track team presence.
                </p>
                <div className="d-flex flex-wrap gap-2">
                  <Link to="/employer/post-job" className="btn btn-accent btn-sm px-3 fw-semibold">
                    <i className="bi bi-plus-circle me-1"></i>Post a New Job
                  </Link>
                  <Link to="/employer/applicants" className="btn btn-outline-light btn-sm px-3">
                    <i className="bi bi-people me-1"></i>Review Applicants
                  </Link>
                  <Link to="/employer/employees" className="btn btn-outline-light btn-sm px-3">
                    <i className="bi bi-person-badge me-1"></i>Staff Directory
                  </Link>
                </div>
              </div>

              {/* Job Posting Status Pill */}
              <div className="col-lg-4 text-center text-lg-end">
                <div className="bg-white bg-opacity-10 p-3 rounded-3 d-inline-block text-start w-100" style={{ maxWidth: '300px' }}>
                  <div className="text-muted small mb-1 text-white-50">Recruitment Status</div>
                  <div className="d-flex align-items-baseline gap-2 mb-2">
                    <span className="fs-4 fw-bold text-info">Free & Unlimited</span>
                  </div>
                  <div className="small opacity-90">
                    <i className="bi bi-check-circle-fill text-success me-1"></i>
                    Direct Job Posting & Attendance Active
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Metrics Row */}
          <div className="row g-3">
            <div className="col-md-3 col-6">
              <div className="card p-3 border-0 shadow-sm">
                <div className="d-flex align-items-center justify-content-between mb-1">
                  <small className="text-muted fw-semibold">Active Jobs</small>
                  <i className="bi bi-briefcase-fill text-primary fs-5"></i>
                </div>
                <h3 className="fw-bold mb-0 text-navy">{stats?.activeJobs || 0}</h3>
              </div>
            </div>

            <div className="col-md-3 col-6">
              <div className="card p-3 border-0 shadow-sm">
                <div className="d-flex align-items-center justify-content-between mb-1">
                  <small className="text-muted fw-semibold">Total Applicants</small>
                  <i className="bi bi-person-lines-fill text-info fs-5"></i>
                </div>
                <h3 className="fw-bold mb-0 text-info">{stats?.totalApplicants || 0}</h3>
              </div>
            </div>

            <div className="col-md-3 col-6">
              <div className="card p-3 border-0 shadow-sm">
                <div className="d-flex align-items-center justify-content-between mb-1">
                  <small className="text-muted fw-semibold">Shortlisted</small>
                  <i className="bi bi-star-fill text-success fs-5"></i>
                </div>
                <h3 className="fw-bold mb-0 text-success">{stats?.shortlisted || 0}</h3>
              </div>
            </div>

            <div className="col-md-3 col-6">
              <div className="card p-3 border-0 shadow-sm">
                <div className="d-flex align-items-center justify-content-between mb-1">
                  <small className="text-muted fw-semibold">Interviews</small>
                  <i className="bi bi-calendar-check text-warning fs-5"></i>
                </div>
                <h3 className="fw-bold mb-0 text-warning">{stats?.interviewsCount || 0}</h3>
              </div>
            </div>
          </div>

          {/* Recent Applicants Table */}
          <div className="card p-4 border-0 shadow-sm">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <div>
                <h6 className="fw-bold mb-0">Recent Candidate Applications</h6>
                <small className="text-muted">Candidates who recently applied to your vacancies.</small>
              </div>
              <Link to="/employer/applicants" className="btn btn-outline-navy btn-sm">
                View All Applicants
              </Link>
            </div>

            {recentApps.length === 0 ? (
              <div className="text-center py-4 text-muted">
                <i className="bi bi-people fs-2 mb-2 d-block"></i>
                <p className="small mb-2">No applications received yet.</p>
                <Link to="/employer/post-job" className="btn btn-navy btn-sm">
                  Publish a Job Opening
                </Link>
              </div>
            ) : (
              <div className="table-responsive">
                <table className="table table-hover align-middle mb-0">
                  <thead className="table-light">
                    <tr style={{ fontSize: '0.85rem' }}>
                      <th>Candidate Name</th>
                      <th>Applied Position</th>
                      <th>Applied Date</th>
                      <th className="text-end">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentApps.map((app) => (
                      <tr key={app.id}>
                        <td>
                          <div className="fw-bold text-main">{app.seeker?.user?.fullName}</div>
                          <small className="text-muted">{app.seeker?.user?.email}</small>
                        </td>
                        <td>
                          <span className="badge badge-soft-primary">{app.job?.title}</span>
                        </td>
                        <td>
                          <small className="text-muted">{new Date(app.createdAt).toLocaleDateString()}</small>
                        </td>
                        <td className="text-end">
                          <Link to="/employer/applicants" className="btn btn-sm btn-outline-navy">
                            Review in ATS
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </DashboardLayout>
  );
};

export default EmployerDashboard;
