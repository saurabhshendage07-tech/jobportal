import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import Navbar from '../../components/common/Navbar';
import Footer from '../../components/common/Footer';
import ScreeningModal from '../../components/common/ScreeningModal';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

const JobDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAuthenticated, isSeeker, loading: authLoading } = useAuth();
  const { success, error, warning } = useToast();

  const [job, setJob] = useState(null);
  const [similarJobs, setSimilarJobs] = useState([]);
  const [loading, setLoading] = useState(true);

  // Modals
  const [showApplyModal, setShowApplyModal] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportReason, setReportReason] = useState('Suspicious or inaccurate details');
  const [reportDetails, setReportDetails] = useState('');
  const [submittingReport, setSubmittingReport] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticated) {
      setJob(null);
      setSimilarJobs([]);
      setLoading(false);
      return;
    }

    const fetchJob = async () => {
      setLoading(true);
      try {
        const res = await api.get(`/jobs/${id}`);
        if (res.success) {
          setJob(res.data);
          setSimilarJobs(res.similarJobs || []);
        }
      } catch (err) {
        console.error('Failed to load job details:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchJob();
  }, [id, authLoading, isAuthenticated]);

  const handleToggleSave = async () => {
    if (!isAuthenticated || !isSeeker) {
      error('Please sign in as a candidate to save jobs.');
      return;
    }

    try {
      const res = await api.post(`/seeker/jobs/${job.id}/save`);
      if (res.success) {
        success(res.message);
        setJob((prev) => ({ ...prev, isSaved: res.isSaved }));
      }
    } catch (err) {
      error('Failed to update bookmark.');
    }
  };

  const handleApplyClick = () => {
    if (!isAuthenticated) {
      navigate(`/login?redirect=${encodeURIComponent(`/jobs/${job.id}`)}`);
      return;
    }
    if (!isSeeker) {
      warning('Only job seeker candidate accounts can apply to vacancies.');
      return;
    }
    if (job.hasApplied) {
      warning(`You have already applied for this role. Current stage: ${job.applicationStatus?.replace('_', ' ')}`);
      return;
    }
    setShowApplyModal(true);
  };

  const handleAppliedSuccess = (application) => {
    setJob((prev) => ({
      ...prev,
      hasApplied: true,
      applicationStatus: application.status,
    }));
  };

  const handleReportSubmit = async (e) => {
    e.preventDefault();
    setSubmittingReport(true);
    try {
      const res = await api.post(`/jobs/${job.id}/report`, {
        reason: reportReason,
        details: reportDetails,
      });
      if (res.success) {
        success(res.message);
        setShowReportModal(false);
        setReportDetails('');
      }
    } catch (err) {
      error('Failed to submit report.');
    } finally {
      setSubmittingReport(false);
    }
  };

  if (loading) {
    return (
      <div className="d-flex flex-column min-vh-100">
        <Navbar />
        <div className="container py-5 text-center flex-grow-1">
          <div className="spinner-border text-primary" role="status"></div>
          <div className="mt-2 text-muted">Loading job details...</div>
        </div>
        <Footer />
      </div>
    );
  }

  if (!authLoading && !isAuthenticated) {
    return (
      <div className="d-flex flex-column min-vh-100">
        <Navbar />
        <div className="container py-5 text-center flex-grow-1 d-flex align-items-center justify-content-center">
          <div className="card p-5 border-0 shadow-sm" style={{ maxWidth: '520px', borderRadius: '20px' }}>
            <i className="bi bi-person-lock fs-1 text-primary mb-3 d-block"></i>
            <h4 className="fw-bold mb-2">Sign In to View Job Details</h4>
            <p className="text-muted small mb-4">
              Please sign in with your Seeker account to view full job specifications and apply.
            </p>
            <div className="d-flex flex-wrap justify-content-center gap-2">
              <Link to={`/login?redirect=${encodeURIComponent(`/jobs/${id}`)}`} className="btn btn-navy px-4">
                Sign In as Seeker
              </Link>
              <Link to="/register" className="btn btn-outline-navy px-4">
                Create Account
              </Link>
            </div>
          </div>
        </div>
        <Footer />
      </div>
    );
  }

  if (!job) {
    return (
      <div className="d-flex flex-column min-vh-100">
        <Navbar />
        <div className="container py-5 text-center flex-grow-1">
          <i className="bi bi-file-earmark-x fs-1 text-muted mb-3"></i>
          <h3>Job Vacancy Not Found</h3>
          <p className="text-muted">This job listing may have expired or was removed by the employer.</p>
          <Link to="/jobs" className="btn btn-navy mt-2">
            Browse Other Openings
          </Link>
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="d-flex flex-column min-vh-100">
      <Navbar />

      {/* Header Banner */}
      <section className="bg-navy text-white py-5">
        <div className="container">
          <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-4">
            <div className="d-flex gap-3 align-items-center">
              <div
                style={{
                  width: '64px',
                  height: '64px',
                  borderRadius: '16px',
                  backgroundColor: '#ffffff',
                  color: '#0f2a4a',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: '800',
                  fontSize: '1.75rem',
                }}
              >
                {job.companyName ? job.companyName.charAt(0) : 'J'}
              </div>
              <div>
                <div className="d-flex align-items-center gap-2 mb-1">
                  <span className="opacity-90 fw-semibold">{job.companyName}</span>
                  {job.employer?.verificationStatus === 'APPROVED' && (
                    <span className="badge bg-primary d-inline-flex align-items-center gap-1" style={{ fontSize: '0.7rem' }}>
                      <i className="bi bi-patch-check-fill"></i>Verified Employer
                    </span>
                  )}
                  {job.isFeatured && <span className="badge bg-warning text-dark">Featured</span>}
                </div>
                <h2 className="fw-bold mb-2 text-white">{job.title}</h2>
                <div className="d-flex flex-wrap gap-3 small opacity-75">
                  <span><i className="bi bi-geo-alt me-1"></i>{job.location}</span>
                  <span><i className="bi bi-briefcase me-1"></i>{job.category?.name || 'General'}</span>
                  <span><i className="bi bi-clock me-1"></i>{(job.employmentType || 'FULL_TIME').replace(/_/g, ' ')}</span>
                  <span><i className="bi bi-laptop me-1"></i>{job.workplaceType || 'ONSITE'}</span>
                </div>
              </div>
            </div>

            {/* Right Action */}
            <div className="d-flex flex-column align-items-md-end gap-2">
              <div className="fw-bold text-info fs-4">
                {job.minSalary && job.maxSalary
                  ? `₹${(job.minSalary / 100000).toFixed(1)}L - ₹${(job.maxSalary / 100000).toFixed(1)}L / yr`
                  : job.minSalary
                    ? `₹${(job.minSalary / 100000).toFixed(1)}L+ / yr`
                    : 'Competitive Salary'}
              </div>

              <div className="d-flex gap-2">
                {isSeeker && (
                  <button
                    className={`btn ${job.isSaved ? 'btn-danger' : 'btn-outline-light'} px-3`}
                    onClick={handleToggleSave}
                    title={job.isSaved ? 'Saved to Bookmarks' : 'Save Job'}
                  >
                    <i className={`bi ${job.isSaved ? 'bi-bookmark-fill' : 'bi-bookmark'} me-1`}></i>
                    {job.isSaved ? 'Saved' : 'Save'}
                  </button>
                )}

                {job.hasApplied ? (
                  <span className="btn btn-success disabled px-4">
                    <i className="bi bi-check-circle-fill me-1"></i>Applied ({job.applicationStatus?.replace('_', ' ')})
                  </span>
                ) : (
                  <button className="btn btn-accent px-4 fw-bold" onClick={handleApplyClick}>
                    <i className="bi bi-send-fill me-1"></i>Apply Now
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Details Body */}
      <div className="container py-5 flex-grow-1">
        <div className="row g-4">
          {/* Left Column: Job Description & Details */}
          <div className="col-lg-8">
            <div className="card p-4 border-0 shadow-sm mb-4">
              <h5 className="fw-bold mb-3 border-bottom pb-2">Role Overview</h5>
              <div style={{ whiteSpace: 'pre-line', lineHeight: '1.8' }} className="text-muted mb-4">
                {job.description}
              </div>

              {job.responsibilities && (
                <>
                  <h5 className="fw-bold mb-3 border-bottom pb-2">Key Responsibilities</h5>
                  <div style={{ whiteSpace: 'pre-line', lineHeight: '1.8' }} className="text-muted mb-4">
                    {job.responsibilities}
                  </div>
                </>
              )}

              {job.qualifications && (
                <>
                  <h5 className="fw-bold mb-3 border-bottom pb-2">Qualifications & Requirements</h5>
                  <div style={{ whiteSpace: 'pre-line', lineHeight: '1.8' }} className="text-muted mb-4">
                    {job.qualifications}
                  </div>
                </>
              )}

              {/* Skills Required */}
              {job.skills && job.skills.length > 0 && (
                <>
                  <h5 className="fw-bold mb-3 border-bottom pb-2">Required Skills & Technologies</h5>
                  <div className="d-flex flex-wrap gap-2 mb-4">
                    {job.skills.map((s) => (
                      <span key={s.id} className="badge bg-light text-primary border px-3 py-2 fs-6 fw-semibold">
                        {s.name}
                      </span>
                    ))}
                  </div>
                </>
              )}

              {/* Report button */}
              <div className="pt-3 border-top d-flex justify-content-between align-items-center">
                <small className="text-muted">Job ID: #{job.id} • Views: {job.viewsCount || 0}</small>
                <button
                  className="btn btn-sm btn-link text-danger text-decoration-none p-0"
                  onClick={() => setShowReportModal(true)}
                >
                  <i className="bi bi-flag me-1"></i>Report suspicious job
                </button>
              </div>
            </div>

            {/* Similar Recommended Jobs */}
            {similarJobs.length > 0 && (
              <div>
                <h5 className="fw-bold mb-3">Similar Opportunities in {job.category?.name}</h5>
                <div className="row g-3">
                  {similarJobs.map((sim) => (
                    <div key={sim.id} className="col-md-6">
                      <Link to={`/jobs/${sim.id}`} className="card card-hover p-3 text-decoration-none h-100 text-main">
                        <div className="fw-bold text-muted small">{sim.employer?.companyName || sim.companyName}</div>
                        <h6 className="fw-bold mb-1 text-truncate">{sim.title}</h6>
                        <small className="text-muted"><i className="bi bi-geo-alt me-1"></i>{sim.location}</small>
                      </Link>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Company Snapshot & Quick Specs */}
          <div className="col-lg-4">
            {/* Quick Specs */}
            <div className="card p-4 border-0 shadow-sm mb-4">
              <h6 className="fw-bold mb-3">Job Snapshot</h6>
              <ul className="list-unstyled d-flex flex-column gap-3 mb-0" style={{ fontSize: '0.9rem' }}>
                <li className="d-flex justify-content-between">
                  <span className="text-muted"><i className="bi bi-people me-2"></i>Openings:</span>
                  <span className="fw-semibold">{job.openings || 1} positions</span>
                </li>
                <li className="d-flex justify-content-between">
                  <span className="text-muted"><i className="bi bi-briefcase me-2"></i>Experience:</span>
                  <span className="fw-semibold">{job.experienceMin ?? 0}+ years</span>
                </li>
                <li className="d-flex justify-content-between">
                  <span className="text-muted"><i className="bi bi-clock-history me-2"></i>Workplace:</span>
                  <span className="fw-semibold">{job.workplaceType || 'ONSITE'}</span>
                </li>
                <li className="d-flex justify-content-between">
                  <span className="text-muted"><i className="bi bi-calendar-event me-2"></i>Deadline:</span>
                  <span className="fw-semibold">
                    {job.deadline ? new Date(job.deadline).toLocaleDateString() : 'Rolling basis'}
                  </span>
                </li>
                <li className="d-flex justify-content-between">
                  <span className="text-muted"><i className="bi bi-check-circle me-2"></i>Apply Method:</span>
                  <span className="fw-semibold">{job.applicationMethod === 'PORTAL' ? 'Apply on Portal' : 'Contact Employer'}</span>
                </li>
              </ul>
            </div>

            {/* Company Info Card */}
            <div className="card p-4 border-0 shadow-sm">
              <h6 className="fw-bold mb-3">About the Employer</h6>
              <div className="d-flex align-items-center gap-3 mb-3">
                <div
                  style={{
                    width: '48px',
                    height: '48px',
                    borderRadius: '12px',
                    backgroundColor: '#0f2a4a',
                    color: '#ffffff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 'bold',
                    fontSize: '1.25rem',
                  }}
                >
                  {(job.companyName || 'E').charAt(0)}
                </div>
                <div>
                  <h6 className="fw-bold mb-0">{job.companyName || 'Verified Employer'}</h6>
                  <small className="text-muted">{job.employer?.industry || 'Technology & Innovation'}</small>
                </div>
              </div>

              {job.employer?.description && (
                <p className="text-muted small mb-3" style={{ lineHeight: '1.6' }}>
                  {job.employer.description}
                </p>
              )}

              <div className="border-top pt-3 small text-muted">
                {job.employer?.website && (
                  <div className="mb-2">
                    <i className="bi bi-globe me-2"></i>
                    <a
                      href={job.employer.website.startsWith('http') ? job.employer.website : `https://${job.employer.website}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {job.employer.website.replace(/^https?:\/\//, '')}
                    </a>
                  </div>
                )}
                {job.employer?.city && (
                  <div>
                    <i className="bi bi-geo-alt me-2"></i>{job.employer.city}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Screening & Application Modal */}
      <ScreeningModal
        show={showApplyModal}
        onClose={() => setShowApplyModal(false)}
        job={job}
        userProfile={user?.seekerProfile}
        onApplied={handleAppliedSuccess}
      />

      {/* Report Job Modal */}
      {showReportModal && (
        <div className="modal show d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1060 }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content border-0 shadow-lg" style={{ borderRadius: '16px' }}>
              <div className="modal-header border-bottom px-4 py-3">
                <h5 className="modal-title fw-bold text-danger">
                  <i className="bi bi-flag-fill me-2"></i>Report Listing
                </h5>
                <button type="button" className="btn-close" onClick={() => setShowReportModal(false)}></button>
              </div>
              <form onSubmit={handleReportSubmit}>
                <div className="modal-body p-4">
                  <div className="mb-3">
                    <label className="form-label small fw-semibold">Reason for reporting</label>
                    <select
                      className="form-select form-select-sm"
                      value={reportReason}
                      onChange={(e) => setReportReason(e.target.value)}
                    >
                      <option value="Suspicious or fraudulent employer">Suspicious or fraudulent employer</option>
                      <option value="Demanding fees or illegal payments">Demanding fees or illegal payments</option>
                      <option value="Inaccurate salary or job description">Inaccurate salary or job description</option>
                      <option value="Expired or closed vacancy">Expired or closed vacancy</option>
                      <option value="Spam or inappropriate content">Spam or inappropriate content</option>
                    </select>
                  </div>
                  <div className="mb-3">
                    <label className="form-label small fw-semibold">Additional Details (Optional)</label>
                    <textarea
                      className="form-control form-control-sm"
                      rows={3}
                      placeholder="Please explain the issue to help our moderation team review..."
                      value={reportDetails}
                      onChange={(e) => setReportDetails(e.target.value)}
                    />
                  </div>
                </div>
                <div className="modal-footer border-top px-4 py-3">
                  <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setShowReportModal(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-danger btn-sm" disabled={submittingReport}>
                    {submittingReport ? 'Submitting...' : 'Submit Report'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
};

export default JobDetail;
