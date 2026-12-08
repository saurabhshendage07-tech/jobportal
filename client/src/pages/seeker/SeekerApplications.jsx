import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import DashboardLayout from '../../components/common/DashboardLayout';
import { ConfirmationModal } from '../../components/common/ConfirmationModal';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { seekerNavItems } from './seekerNavItems';

const SeekerApplications = () => {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [withdrawId, setWithdrawId] = useState(null);
  const [withdrawing, setWithdrawing] = useState(false);
  const [selectedApp, setSelectedApp] = useState(null); // For viewing details / history modal

  const { success, error } = useToast();

  const fetchApplications = async () => {
    try {
      const res = await api.get('/seeker/applications');
      if (res.success) {
        setApplications(res.data);
      }
    } catch (err) {
      console.error('Error fetching applications:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchApplications();
  }, []);

  const handleWithdrawConfirm = async () => {
    if (!withdrawId) return;
    setWithdrawing(true);
    try {
      const res = await api.post(`/seeker/applications/${withdrawId}/withdraw`);
      if (res.success) {
        success('Application withdrawn successfully.');
        setWithdrawId(null);
        fetchApplications();
      }
    } catch (err) {
      error(err.data?.message || 'Failed to withdraw application.');
    } finally {
      setWithdrawing(false);
    }
  };

  const getStageBadge = (status) => {
    switch (status) {
      case 'APPLIED':
        return <span className="badge badge-soft-primary px-3 py-2">Applied</span>;
      case 'UNDER_REVIEW':
        return <span className="badge badge-soft-warning px-3 py-2">Under Review</span>;
      case 'SHORTLISTED':
        return <span className="badge badge-soft-success px-3 py-2">Shortlisted</span>;
      case 'INTERVIEW_SCHEDULED':
        return <span className="badge badge-soft-info px-3 py-2">Interview Scheduled</span>;
      case 'SELECTED':
        return <span className="badge bg-success px-3 py-2">Selected / Offer</span>;
      case 'REJECTED':
        return <span className="badge badge-soft-danger px-3 py-2">Not Selected</span>;
      case 'WITHDRAWN':
        return <span className="badge badge-soft-secondary px-3 py-2">Withdrawn</span>;
      default:
        return <span className="badge bg-secondary px-3 py-2">{status}</span>;
    }
  };

  return (
    <DashboardLayout title="My Job Applications" navItems={seekerNavItems}>
      <div className="card p-4 border-0 shadow-sm">
        <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-2">
          <div>
            <h5 className="fw-bold mb-1">Track Application History</h5>
            <p className="text-muted small mb-0">Monitor your recruitment stages across submitted applications.</p>
          </div>
          <Link to="/jobs" className="btn btn-navy btn-sm">
            <i className="bi bi-search me-1"></i>Explore More Jobs
          </Link>
        </div>

        {loading ? (
          <div className="text-center py-5">
            <div className="spinner-border text-primary" role="status"></div>
          </div>
        ) : applications.length === 0 ? (
          <div className="text-center py-5 text-muted">
            <i className="bi bi-briefcase fs-1 mb-2 d-block"></i>
            <h6>No applications submitted yet</h6>
            <p className="small mb-3">Discover verified jobs and apply with your profile resume.</p>
            <Link to="/jobs" className="btn btn-navy btn-sm">
              Browse Openings
            </Link>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr style={{ fontSize: '0.85rem' }}>
                  <th>Job Title & Company</th>
                  <th>Location</th>
                  <th>Applied On</th>
                  <th>Status Stage</th>
                  <th className="text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {applications.map((app) => (
                  <tr key={app.id}>
                    <td>
                      <div className="fw-bold text-main">{app.job?.title}</div>
                      <div className="text-muted small">{app.job?.companyName}</div>
                    </td>
                    <td>
                      <small className="text-muted">{app.job?.location}</small>
                    </td>
                    <td>
                      <small className="text-muted">
                        {new Date(app.createdAt).toLocaleDateString()}
                      </small>
                    </td>
                    <td>
                      {getStageBadge(app.status)}
                      {(app.interview || app.interviewDetails)?.scheduledAt && (
                        <div className="small text-info fw-semibold mt-1" style={{ fontSize: '0.75rem' }}>
                          <i className="bi bi-calendar-event me-1"></i>
                          {new Date((app.interview || app.interviewDetails).scheduledAt).toLocaleString()}
                        </div>
                      )}
                    </td>
                    <td className="text-end">
                      <div className="d-flex justify-content-end gap-2">
                        <button
                          className="btn btn-sm btn-outline-primary"
                          onClick={() => setSelectedApp(app)}
                          title="View Application Details"
                        >
                          <i className="bi bi-eye me-1"></i>View
                        </button>

                        {!['WITHDRAWN', 'REJECTED', 'SELECTED'].includes(app.status) && (
                          <button
                            className="btn btn-sm btn-outline-danger"
                            onClick={() => setWithdrawId(app.id)}
                            title="Withdraw Application"
                          >
                            <i className="bi bi-x-circle"></i>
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

      {/* Confirmation Modal for Withdrawal */}
      <ConfirmationModal
        show={Boolean(withdrawId)}
        title="Withdraw Application?"
        message="Are you sure you want to withdraw this application? The employer will be notified, and you will not be able to re-apply immediately."
        confirmText="Yes, Withdraw"
        confirmVariant="danger"
        loading={withdrawing}
        onConfirm={handleWithdrawConfirm}
        onCancel={() => setWithdrawId(null)}
      />

      {/* Application Details Modal */}
      {selectedApp && (
        <div className="modal show d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1060 }}>
          <div className="modal-dialog modal-dialog-centered modal-lg">
            <div className="modal-content border-0 shadow-lg" style={{ borderRadius: '16px' }}>
              <div className="modal-header border-bottom px-4 py-3">
                <div>
                  <h5 className="modal-title fw-bold">{selectedApp.job?.title}</h5>
                  <small className="text-muted">{selectedApp.job?.companyName}</small>
                </div>
                <button type="button" className="btn-close" onClick={() => setSelectedApp(null)}></button>
              </div>

              <div className="modal-body p-4" style={{ maxHeight: '70vh', overflowY: 'auto' }}>
                <div className="d-flex justify-content-between align-items-center mb-3 p-3 bg-light rounded-3 flex-wrap gap-2">
                  <div>
                    <small className="text-muted d-block">Current Hiring Stage</small>
                    <div className="mt-1">{getStageBadge(selectedApp.status)}</div>
                  </div>
                  <div>
                    <small className="text-muted d-block">Submission Date</small>
                    <span className="fw-semibold small">{new Date(selectedApp.createdAt).toLocaleString()}</span>
                  </div>
                </div>

                {/* Role Info Summary */}
                <div className="d-flex flex-wrap gap-2 mb-4">
                  {selectedApp.job?.location && (
                    <span className="badge badge-soft-secondary">
                      <i className="bi bi-geo-alt me-1"></i>{selectedApp.job.location}
                    </span>
                  )}
                  {selectedApp.job?.employmentType && (
                    <span className="badge badge-soft-info">
                      <i className="bi bi-clock me-1"></i>{selectedApp.job.employmentType.replace(/_/g, ' ')}
                    </span>
                  )}
                  {selectedApp.job?.workplaceType && (
                    <span className="badge badge-soft-primary">
                      <i className="bi bi-laptop me-1"></i>{selectedApp.job.workplaceType}
                    </span>
                  )}
                  {selectedApp.job?.minSalary && (
                    <span className="badge badge-soft-success">
                      ₹{(selectedApp.job.minSalary / 100000).toFixed(1)}L
                      {selectedApp.job.maxSalary ? ` - ₹${(selectedApp.job.maxSalary / 100000).toFixed(1)}L` : '+'} / yr
                    </span>
                  )}
                </div>

                {/* Scheduled Interview Card if scheduled by Job Poster */}
                {(selectedApp.interview || selectedApp.interviewDetails) && (() => {
                  const iv = selectedApp.interview || selectedApp.interviewDetails;
                  const isLink = /^https?:\/\//i.test(String(iv.locationOrLink || '').trim());
                  return (
                    <div className="p-3 rounded-3 border border-info bg-light mb-4">
                      <div className="d-flex justify-content-between align-items-center mb-2">
                        <h6 className="fw-bold text-primary mb-0">
                          <i className="bi bi-calendar-check me-2"></i>Scheduled Interview Details
                        </h6>
                        <span className="badge bg-info text-dark">{iv.interviewType || 'Online'}</span>
                      </div>
                      <div className="small mb-1">
                        <strong>Date & Time:</strong> {new Date(iv.scheduledAt).toLocaleString()} ({iv.durationMinutes || 45} mins)
                      </div>
                      {iv.notes && (
                        <div className="small text-muted mb-2">
                          <strong>Instructions:</strong> {iv.notes}
                        </div>
                      )}
                      {isLink ? (
                        <a href={iv.locationOrLink} target="_blank" rel="noreferrer" className="btn btn-navy btn-sm mt-1">
                          <i className="bi bi-camera-video me-1"></i>Join Interview Link
                        </a>
                      ) : (
                        <div className="small">
                          <strong>Venue / Location:</strong> {iv.locationOrLink}
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Status Timeline History */}
                <h6 className="fw-bold mb-3 border-bottom pb-2">Hiring Stage Timeline</h6>
                <div className="d-flex flex-column gap-3 mb-4">
                  {selectedApp.statusHistory?.map((hist, idx) => (
                    <div key={idx} className="d-flex align-items-start gap-3">
                      <div className="bg-primary text-white rounded-circle p-1 d-flex align-items-center justify-content-center" style={{ width: '24px', height: '24px', fontSize: '0.75rem' }}>
                        {idx + 1}
                      </div>
                      <div>
                        <div className="fw-semibold small">{(hist.status || '').replace(/_/g, ' ')}</div>
                        <small className="text-muted d-block">{hist.notes || 'Status updated by recruitment team.'}</small>
                        <small className="text-muted" style={{ fontSize: '0.75rem' }}>
                          By {hist.changedBy} on {new Date(hist.createdAt).toLocaleString()}
                        </small>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Screening Answers */}
                {selectedApp.answers && selectedApp.answers.length > 0 && (
                  <div className="mb-4">
                    <h6 className="fw-bold mb-3 border-bottom pb-2">Submitted Screening Responses</h6>
                    {selectedApp.answers.map((ans, idx) => (
                      <div key={idx} className="bg-light p-3 rounded-3 mb-2">
                        <small className="fw-bold text-navy d-block mb-1">{ans.questionText}</small>
                        <div className="small text-muted">{ans.answerText}</div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Cover Letter */}
                {selectedApp.coverLetter && (
                  <div>
                    <h6 className="fw-bold mb-2 border-bottom pb-2">Cover Letter</h6>
                    <p className="small text-muted" style={{ whiteSpace: 'pre-line' }}>{selectedApp.coverLetter}</p>
                  </div>
                )}
              </div>

              <div className="modal-footer border-top px-4 py-3 d-flex justify-content-between">
                {(selectedApp.jobId || selectedApp.job?.id) ? (
                  <Link
                    to={`/jobs/${selectedApp.jobId || selectedApp.job.id}`}
                    className="btn btn-navy btn-sm"
                  >
                    <i className="bi bi-box-arrow-up-right me-1"></i>View Full Job Details
                  </Link>
                ) : (
                  <span />
                )}
                <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setSelectedApp(null)}>
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
};

export default SeekerApplications;
