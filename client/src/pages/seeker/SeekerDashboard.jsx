import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import DashboardLayout from '../../components/common/DashboardLayout';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { seekerNavItems } from './seekerNavItems';

const SeekerDashboard = () => {
  const { user } = useAuth();
  const { success, error } = useToast();
  const [profile, setProfile] = useState(null);
  const [applications, setApplications] = useState([]);
  const [interviews, setInterviews] = useState([]);
  const [availableJobs, setAvailableJobs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadDashboard = async () => {
      try {
        const [profRes, appRes, intRes, jobsRes] = await Promise.all([
          api.get('/seeker/profile'),
          api.get('/seeker/applications'),
          api.get('/seeker/interviews'),
          api.get('/jobs/search?limit=6'),
        ]);

        if (profRes.success) setProfile(profRes.profile);
        if (appRes.success) setApplications(appRes.data);
        if (intRes.success) setInterviews(resOrEmpty(intRes.data));
        if (jobsRes.success) setAvailableJobs(resOrEmpty(jobsRes.data));
      } catch (err) {
        console.error('Error loading seeker dashboard:', err);
      } finally {
        setLoading(false);
      }
    };

    loadDashboard();
  }, []);

  const handleToggleSave = async (jobId) => {
    try {
      const res = await api.post(`/seeker/jobs/${jobId}/save`);
      if (res.success) {
        success(res.message);
        setAvailableJobs((prev) =>
          prev.map((j) => (j.id === jobId ? { ...j, isSaved: res.isSaved } : j))
        );
      }
    } catch (err) {
      error('Failed to update bookmark.');
    }
  };

  const resOrEmpty = (arr) => (Array.isArray(arr) ? arr : []);

  const appliedCount = applications.length;
  const shortlistedCount = applications.filter((a) => a.status === 'SHORTLISTED').length;
  const interviewCount = applications.filter((a) => a.status === 'INTERVIEW_SCHEDULED').length;
  const underReviewCount = applications.filter((a) => a.status === 'UNDER_REVIEW').length;

  const completion = profile?.profileCompletion || 20;

  return (
    <DashboardLayout title="Candidate Dashboard" navItems={seekerNavItems}>
      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-primary" role="status"></div>
        </div>
      ) : (
        <div className="d-flex flex-column gap-4">
          {/* Welcome Banner */}
          <div className="card border-0 bg-navy text-white p-4" style={{ borderRadius: '16px' }}>
            <div className="row align-items-center g-3">
              <div className="col-md-8">
                <h3 className="fw-bold mb-1 text-white">Welcome back, {user?.fullName}!</h3>
                <p className="opacity-90 mb-3" style={{ fontSize: '0.95rem' }}>
                  {profile?.headline || 'Complete your profile to unlock verified recruiter recommendations.'}
                </p>
                <div className="d-flex flex-wrap gap-2">
                  <Link to="/seeker/jobs" className="btn btn-accent btn-sm px-3">
                    <i className="bi bi-search me-1"></i>View Posted Jobs
                  </Link>
                  <Link to="/seeker/profile" className="btn btn-outline-light btn-sm px-3">
                    <i className="bi bi-pencil-square me-1"></i>Edit Profile
                  </Link>
                </div>
              </div>

              {/* Profile Completion Indicator */}
              <div className="col-md-4">
                <div className="bg-white bg-opacity-10 p-3 rounded-3 text-center">
                  <div className="d-flex justify-content-between align-items-center mb-1 small">
                    <span>Profile Score</span>
                    <strong className="text-info">{completion}%</strong>
                  </div>
                  <div className="progress" style={{ height: '8px' }}>
                    <div
                      className={`progress-bar ${completion >= 80 ? 'bg-success' : 'bg-info'}`}
                      role="progressbar"
                      style={{ width: `${completion}%` }}
                    ></div>
                  </div>
                  <small className="opacity-75 d-block mt-2" style={{ fontSize: '0.75rem' }}>
                    {completion >= 80 ? 'Profile in great shape!' : 'Add skills & resume to reach 100%'}
                  </small>
                </div>
              </div>
            </div>
          </div>

          {/* Quick Metrics Cards */}
          <div className="row g-3">
            <div className="col-md-3 col-6">
              <div className="card p-3 border-0 shadow-sm">
                <div className="d-flex align-items-center justify-content-between mb-1">
                  <small className="text-muted fw-semibold">Total Applied</small>
                  <i className="bi bi-send text-primary fs-5"></i>
                </div>
                <h3 className="fw-bold mb-0 text-navy">{appliedCount}</h3>
              </div>
            </div>

            <div className="col-md-3 col-6">
              <div className="card p-3 border-0 shadow-sm">
                <div className="d-flex align-items-center justify-content-between mb-1">
                  <small className="text-muted fw-semibold">Under Review</small>
                  <i className="bi bi-hourglass-split text-warning fs-5"></i>
                </div>
                <h3 className="fw-bold mb-0 text-warning">{underReviewCount}</h3>
              </div>
            </div>

            <div className="col-md-3 col-6">
              <div className="card p-3 border-0 shadow-sm">
                <div className="d-flex align-items-center justify-content-between mb-1">
                  <small className="text-muted fw-semibold">Shortlisted</small>
                  <i className="bi bi-star-fill text-success fs-5"></i>
                </div>
                <h3 className="fw-bold mb-0 text-success">{shortlistedCount}</h3>
              </div>
            </div>

            <div className="col-md-3 col-6">
              <div className="card p-3 border-0 shadow-sm">
                <div className="d-flex align-items-center justify-content-between mb-1">
                  <small className="text-muted fw-semibold">Interviews</small>
                  <i className="bi bi-camera-video text-info fs-5"></i>
                </div>
                <h3 className="fw-bold mb-0 text-info">{interviewCount}</h3>
              </div>
            </div>
          </div>

          <div className="card p-4 border-0 shadow-sm">
            <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
              <div>
                <h6 className="fw-bold mb-0">Posted Job Openings</h6>
                <small className="text-muted">Vacancies posted by verified employers — exclusively visible after Seeker sign-in.</small>
              </div>
              <Link to="/seeker/jobs" className="btn btn-navy btn-sm">
                Browse All Posted Jobs <i className="bi bi-arrow-right ms-1"></i>
              </Link>
            </div>

            {availableJobs.length === 0 ? (
              <div className="text-center py-4 text-muted small">No active job postings available right now.</div>
            ) : (
              <div className="row g-3">
                {availableJobs.map((job) => (
                  <div key={job.id} className="col-md-6">
                    <div className="p-3 rounded-3 border bg-light h-100 d-flex flex-column justify-content-between gap-2">
                      <div>
                        <div className="d-flex justify-content-between align-items-start gap-2">
                          <div>
                            <div className="small text-muted fw-semibold">{job.companyName}</div>
                            <h6 className="fw-bold mb-1">{job.title}</h6>
                          </div>
                          <button
                            type="button"
                            className={`btn btn-sm ${job.isSaved ? 'btn-danger' : 'btn-outline-secondary'} rounded-circle`}
                            style={{ width: '32px', height: '32px', padding: 0 }}
                            onClick={() => handleToggleSave(job.id)}
                            title={job.isSaved ? 'Saved' : 'Save Job'}
                          >
                            <i className={`bi ${job.isSaved ? 'bi-bookmark-fill' : 'bi-bookmark'}`}></i>
                          </button>
                        </div>
                        <div className="d-flex flex-wrap gap-1 mt-1">
                          <span className="badge bg-white text-muted border">{job.location}</span>
                          <span className="badge badge-soft-info">{(job.employmentType || 'FULL_TIME').replace(/_/g, ' ')}</span>
                          <span className="badge badge-soft-primary">{job.workplaceType || 'ONSITE'}</span>
                        </div>
                      </div>

                      <div className="d-flex justify-content-between align-items-center pt-2 border-top">
                        <small className="fw-bold text-success">
                          {job.minSalary && job.maxSalary
                            ? `₹${(job.minSalary / 100000).toFixed(1)}L - ₹${(job.maxSalary / 100000).toFixed(1)}L`
                            : job.minSalary
                              ? `₹${(job.minSalary / 100000).toFixed(1)}L+`
                              : 'Competitive'}
                        </small>
                        <Link to={`/jobs/${job.id}`} className="btn btn-navy btn-sm">
                          View Details & Apply
                        </Link>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="row g-4">
            {/* Recent Applications List */}
            <div className="col-lg-8">
              <div className="card p-4 border-0 shadow-sm h-100">
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <h6 className="fw-bold mb-0">Recent Applications</h6>
                  <Link to="/seeker/applications" className="small text-decoration-none">
                    View All ({applications.length})
                  </Link>
                </div>

                {applications.length === 0 ? (
                  <div className="text-center py-4 text-muted">
                    <i className="bi bi-briefcase fs-2 mb-2 d-block"></i>
                    <p className="small mb-2">You haven't submitted any job applications yet.</p>
                    <Link to="/seeker/jobs" className="btn btn-navy btn-sm">
                      Explore Open Vacancies
                    </Link>
                  </div>
                ) : (
                  <div className="d-flex flex-column gap-3">
                    {applications.slice(0, 5).map((app) => {
                      const iv = app.interview || app.interviewDetails;
                      return (
                        <div
                          key={app.id}
                          className="p-3 rounded-3 border d-flex flex-column flex-sm-row justify-content-between align-items-sm-center gap-2"
                        >
                          <div>
                            <h6 className="fw-bold mb-1">{app.job?.title}</h6>
                            <div className="text-muted small">
                              {app.job?.companyName} • Applied on {new Date(app.createdAt).toLocaleDateString()}
                            </div>
                            {iv?.scheduledAt && (
                              <div className="text-info small fw-semibold mt-1">
                                <i className="bi bi-calendar-event me-1"></i>
                                Interview: {new Date(iv.scheduledAt).toLocaleString()} ({iv.interviewType || 'Online'})
                              </div>
                            )}
                          </div>

                          <div className="d-flex align-items-center gap-2">
                            <span
                              className={`badge ${
                                app.status === 'SELECTED'
                                  ? 'bg-success'
                                  : app.status === 'SHORTLISTED'
                                    ? 'badge-soft-success'
                                    : app.status === 'INTERVIEW_SCHEDULED'
                                      ? 'badge-soft-info'
                                      : app.status === 'UNDER_REVIEW'
                                        ? 'badge-soft-warning'
                                        : app.status === 'REJECTED'
                                          ? 'badge-soft-danger'
                                          : 'badge-soft-primary'
                              } px-3 py-2`}
                            >
                              {(app.status || 'APPLIED').replace(/_/g, ' ')}
                            </span>
                            <Link to={`/jobs/${app.job?.id}`} className="btn btn-sm btn-outline-secondary">
                              View
                            </Link>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Upcoming Interviews Widget */}
            <div className="col-lg-4">
              <div className="card p-4 border-0 shadow-sm h-100">
                <h6 className="fw-bold mb-3">Upcoming Interviews</h6>
                {interviews.length === 0 ? (
                  <div className="text-center py-4 text-muted">
                    <i className="bi bi-calendar-x fs-2 mb-2 d-block"></i>
                    <p className="small">No scheduled interviews currently.</p>
                  </div>
                ) : (
                  <div className="d-flex flex-column gap-3">
                    {interviews.map((int) => (
                      <div key={int.id} className="p-3 bg-light rounded-3 border">
                        <div className="fw-bold small text-navy">{int.application?.job?.companyName}</div>
                        <div className="fw-semibold small">{int.application?.job?.title}</div>
                        <div className="text-primary small mt-1">
                          <i className="bi bi-calendar-event me-1"></i>
                          {new Date(int.scheduledAt).toLocaleString()}
                        </div>
                        <div className="mt-2">
                          {/^https?:\/\//i.test(String(int.locationOrLink || '').trim()) ? (
                            <a
                              href={int.locationOrLink}
                              target="_blank"
                              rel="noreferrer"
                              className="btn btn-navy btn-sm w-100"
                            >
                              <i className="bi bi-camera-video me-1"></i>Join Interview
                            </a>
                          ) : (
                            <div className="small text-muted bg-white p-2 rounded border">
                              <i className="bi bi-geo-alt me-1 text-primary"></i>
                              Venue: <strong>{int.locationOrLink || 'To be confirmed'}</strong>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
};

export default SeekerDashboard;
