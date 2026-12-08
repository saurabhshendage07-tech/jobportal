import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import DashboardLayout from '../../components/common/DashboardLayout';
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

const EmployerApplicants = () => {
  const [searchParams] = useSearchParams();
  const initialJobId = searchParams.get('jobId') || '';

  const [applicants, setApplicants] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [selectedJob, setSelectedJob] = useState(initialJobId);
  const [selectedStage, setSelectedStage] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  // Modals & Active Candidate
  const [activeApplicant, setActiveApplicant] = useState(null);
  const [privateNotes, setPrivateNotes] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);

  // Interview Modal
  const [showInterviewModal, setShowInterviewModal] = useState(false);
  const [interviewForm, setInterviewForm] = useState({
    scheduledAt: '',
    durationMinutes: 45,
    locationOrLink: 'https://meet.google.com/',
    interviewType: 'Online',
    notes: '',
  });
  const [scheduling, setScheduling] = useState(false);

  const { success, error, warning } = useToast();

  const fetchJobs = async () => {
    try {
      const res = await api.get('/employer/jobs');
      if (res.success) setJobs(res.data);
    } catch (e) {}
  };

  const fetchApplicants = async () => {
    setLoading(true);
    try {
      const query = new URLSearchParams();
      if (selectedJob) query.set('jobId', selectedJob);
      if (selectedStage) query.set('status', selectedStage);
      if (searchQuery) query.set('q', searchQuery);

      const res = await api.get(`/employer/applicants?${query.toString()}`);
      if (res.success) {
        setApplicants(res.data);
      }
    } catch (err) {
      console.error('Error fetching applicants:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchJobs();
  }, []);

  useEffect(() => {
    fetchApplicants();
  }, [selectedJob, selectedStage, searchQuery]);

  const handleStageChange = async (applicationId, newStatus) => {
    try {
      const res = await api.put(`/employer/applicants/${applicationId}/stage`, { status: newStatus });
      if (res.success) {
        success(`Applicant stage updated to ${newStatus.replace('_', ' ')}.`);
        fetchApplicants();
        if (activeApplicant && activeApplicant.id === applicationId) {
          setActiveApplicant(res.application);
        }
      }
    } catch (err) {
      error('Failed to update stage.');
    }
  };

  const handleSaveNotes = async () => {
    if (!activeApplicant) return;
    setSavingNotes(true);
    try {
      const res = await api.put(`/employer/applicants/${activeApplicant.id}/notes`, { hiringNotes: privateNotes });
      if (res.success) {
        success('Private hiring notes saved.');
        fetchApplicants();
      }
    } catch (err) {
      error('Failed to save notes.');
    } finally {
      setSavingNotes(false);
    }
  };

  const handleScheduleInterview = async (e) => {
    e.preventDefault();
    if (!interviewForm.scheduledAt || !interviewForm.locationOrLink) {
      warning('Please specify scheduled date/time and meeting link.');
      return;
    }

    setScheduling(true);
    try {
      const res = await api.post(`/employer/applicants/${activeApplicant.id}/interview`, interviewForm);
      if (res.success) {
        success('Interview scheduled! Notification and details sent to candidate.');
        setShowInterviewModal(false);
        setActiveApplicant((prev) =>
          prev
            ? { ...prev, status: 'INTERVIEW_SCHEDULED', interviewDetails: res.interview }
            : prev
        );
        fetchApplicants();
      }
    } catch (err) {
      error(err.data?.message || 'Failed to schedule interview.');
    } finally {
      setScheduling(false);
    }
  };

  const openApplicantDetails = (app) => {
    setActiveApplicant(app);
    setPrivateNotes(app.hiringNotes || '');
  };

  return (
    <DashboardLayout title="Applicant Tracking System (ATS)" navItems={employerNavItems}>
      <div className="card p-4 border-0 shadow-sm mb-4">
        {/* Filter Bar */}
        <div className="row g-3 align-items-center mb-4">
          <div className="col-md-4">
            <label className="form-label small fw-semibold">Filter by Vacancy</label>
            <select
              className="form-select form-select-sm"
              value={selectedJob}
              onChange={(e) => setSelectedJob(e.target.value)}
            >
              <option value="">All Job Postings</option>
              {jobs.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.title} ({j._count?.applications || 0})
                </option>
              ))}
            </select>
          </div>

          <div className="col-md-3">
            <label className="form-label small fw-semibold">Hiring Stage</label>
            <select
              className="form-select form-select-sm"
              value={selectedStage}
              onChange={(e) => setSelectedStage(e.target.value)}
            >
              <option value="">All Stages</option>
              <option value="APPLIED">Applied</option>
              <option value="UNDER_REVIEW">Under Review</option>
              <option value="SHORTLISTED">Shortlisted</option>
              <option value="INTERVIEW_SCHEDULED">Interview Scheduled</option>
              <option value="SELECTED">Selected</option>
              <option value="REJECTED">Rejected</option>
            </select>
          </div>

          <div className="col-md-5">
            <label className="form-label small fw-semibold">Search Candidate</label>
            <div className="input-group input-group-sm">
              <span className="input-group-text bg-white">
                <i className="bi bi-search"></i>
              </span>
              <input
                type="text"
                className="form-control"
                placeholder="Candidate name, email, or skill..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* Applicants Table */}
        {loading ? (
          <div className="text-center py-5">
            <div className="spinner-border text-primary" role="status"></div>
          </div>
        ) : applicants.length === 0 ? (
          <div className="text-center py-5 text-muted">
            <i className="bi bi-people fs-1 mb-2 d-block"></i>
            <h6>No applicants found</h6>
            <p className="small">No candidates currently match the selected filters.</p>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr style={{ fontSize: '0.85rem' }}>
                  <th>Candidate</th>
                  <th>Applied Position</th>
                  <th>Experience & Location</th>
                  <th>Stage</th>
                  <th className="text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {applicants.map((app) => (
                  <tr key={app.id}>
                    <td>
                      <div className="d-flex align-items-center gap-2">
                        <div
                          style={{
                            width: '38px',
                            height: '38px',
                            borderRadius: '10px',
                            backgroundColor: '#0f2a4a',
                            color: '#ffffff',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: 'bold',
                          }}
                        >
                          {app.seeker?.user?.fullName ? app.seeker.user.fullName.charAt(0) : 'C'}
                        </div>
                        <div>
                          <div className="fw-bold text-main">{app.seeker?.user?.fullName}</div>
                          <small className="text-muted">{app.seeker?.user?.email}</small>
                        </div>
                      </div>
                    </td>

                    <td>
                      <span className="badge badge-soft-primary">{app.job?.title}</span>
                      <small className="text-muted d-block mt-1">
                        Applied: {new Date(app.createdAt).toLocaleDateString()}
                      </small>
                    </td>

                    <td>
                      <div className="small fw-semibold">{app.seeker?.experienceYears || 0} years experience</div>
                      <small className="text-muted">{app.seeker?.location || 'Not specified'}</small>
                    </td>

                    <td>
                      <select
                        className="form-select form-select-sm"
                        style={{ width: '160px', fontSize: '0.8rem' }}
                        value={app.status}
                        onChange={(e) => handleStageChange(app.id, e.target.value)}
                      >
                        <option value="APPLIED">Applied</option>
                        <option value="UNDER_REVIEW">Under Review</option>
                        <option value="SHORTLISTED">Shortlisted</option>
                        <option value="INTERVIEW_SCHEDULED">Interview Scheduled</option>
                        <option value="SELECTED">Selected</option>
                        <option value="REJECTED">Rejected</option>
                      </select>
                    </td>

                    <td className="text-end">
                      <button
                        className="btn btn-sm btn-navy px-3"
                        onClick={() => openApplicantDetails(app)}
                      >
                        Review Profile <i className="bi bi-chevron-right ms-1"></i>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Candidate Profile & Screening Review Modal */}
      {activeApplicant && (
        <div className="modal show d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.6)', zIndex: 1060 }}>
          <div className="modal-dialog modal-dialog-centered modal-xl">
            <div className="modal-content border-0 shadow-lg" style={{ borderRadius: '16px' }}>
              <div className="modal-header border-bottom px-4 py-3">
                <div className="d-flex align-items-center gap-3">
                  <div
                    style={{
                      width: '46px',
                      height: '46px',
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
                    {activeApplicant.seeker?.user?.fullName?.charAt(0)}
                  </div>
                  <div>
                    <h5 className="modal-title fw-bold">{activeApplicant.seeker?.user?.fullName}</h5>
                    <small className="text-muted">
                      Applied for: <strong>{activeApplicant.job?.title}</strong> • {new Date(activeApplicant.createdAt).toLocaleDateString()}
                    </small>
                  </div>
                </div>

                <div className="d-flex align-items-center gap-2">
                  <button
                    className="btn btn-sm btn-outline-primary"
                    onClick={() => setShowInterviewModal(true)}
                  >
                    <i className="bi bi-calendar-plus me-1"></i>Schedule Interview
                  </button>
                  <button type="button" className="btn-close" onClick={() => setActiveApplicant(null)}></button>
                </div>
              </div>

              <div className="modal-body p-4" style={{ maxHeight: '72vh', overflowY: 'auto' }}>
                <div className="row g-4">
                  {/* Left Column: Candidate Profile & Screening */}
                  <div className="col-lg-8">
                    {/* Resume Download Action */}
                    <div className="p-3 bg-light rounded-3 mb-4 d-flex justify-content-between align-items-center">
                      <div className="d-flex align-items-center gap-2">
                        <i className="bi bi-file-earmark-pdf-fill text-danger fs-3"></i>
                        <div>
                          <strong className="d-block small">Candidate Resume Document</strong>
                          <small className="text-muted">{activeApplicant.resumeUrl ? 'PDF / DOCX Document Ready' : 'Profile Submission'}</small>
                        </div>
                      </div>
                      {activeApplicant.resumeUrl && (
                        <a
                          href={`http://localhost:5000${activeApplicant.resumeUrl}`}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-navy btn-sm px-3"
                        >
                          <i className="bi bi-download me-1"></i>Download Resume
                        </a>
                      )}
                    </div>

                    {/* Headline & Bio */}
                    {activeApplicant.seeker?.headline && (
                      <div className="mb-3">
                        <h6 className="fw-bold mb-1">Headline</h6>
                        <p className="small text-muted">{activeApplicant.seeker.headline}</p>
                      </div>
                    )}

                    {activeApplicant.seeker?.bio && (
                      <div className="mb-3">
                        <h6 className="fw-bold mb-1">Professional Bio</h6>
                        <p className="small text-muted" style={{ lineHeight: '1.7' }}>{activeApplicant.seeker.bio}</p>
                      </div>
                    )}

                    {/* Screening Question Responses */}
                    {activeApplicant.answers && activeApplicant.answers.length > 0 && (
                      <div className="mb-4">
                        <h6 className="fw-bold mb-3 border-bottom pb-2">Screening Question Answers</h6>
                        <div className="d-flex flex-column gap-2">
                          {activeApplicant.answers.map((ans, idx) => (
                            <div key={idx} className="bg-light p-3 rounded-3">
                              <small className="fw-bold text-navy d-block mb-1">{ans.questionText}</small>
                              <div className="small text-muted">{ans.answerText}</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Cover Letter */}
                    {activeApplicant.coverLetter && (
                      <div className="mb-4">
                        <h6 className="fw-bold mb-2 border-bottom pb-2">Cover Letter</h6>
                        <p className="small text-muted" style={{ whiteSpace: 'pre-line' }}>{activeApplicant.coverLetter}</p>
                      </div>
                    )}

                    {/* Skills */}
                    {activeApplicant.seeker?.skills && activeApplicant.seeker.skills.length > 0 && (
                      <div className="mb-4">
                        <h6 className="fw-bold mb-2 border-bottom pb-2">Technical Skills</h6>
                        <div className="d-flex flex-wrap gap-1">
                          {activeApplicant.seeker.skills.map((sk) => (
                            <span key={sk.id} className="badge bg-light text-navy border px-2 py-2 small">
                              {sk.name} <small className="text-muted">({sk.level})</small>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Right Column: Hiring Stage & Private Notes */}
                  <div className="col-lg-4">
                    <div className="card p-3 border-0 bg-light mb-4">
                      <h6 className="fw-bold mb-3">Hiring Decision Stage</h6>
                      <select
                        className="form-select mb-3"
                        value={activeApplicant.status}
                        onChange={(e) => handleStageChange(activeApplicant.id, e.target.value)}
                      >
                        <option value="APPLIED">Applied</option>
                        <option value="UNDER_REVIEW">Under Review</option>
                        <option value="SHORTLISTED">Shortlisted</option>
                        <option value="INTERVIEW_SCHEDULED">Interview Scheduled</option>
                        <option value="SELECTED">Selected</option>
                        <option value="REJECTED">Rejected</option>
                      </select>
                      <small className="text-muted">Changing stage immediately notifies the candidate by email.</small>
                    </div>

                    {/* Private Hiring Notes */}
                    <div className="card p-3 border-0 bg-light">
                      <h6 className="fw-bold mb-2">Private Internal Notes</h6>
                      <small className="text-muted mb-2 d-block">Visible only to authorized hiring team members.</small>
                      <textarea
                        className="form-control form-control-sm mb-3"
                        rows={4}
                        placeholder="Add candidate feedback, interview observations, rating..."
                        value={privateNotes}
                        onChange={(e) => setPrivateNotes(e.target.value)}
                      />
                      <button
                        className="btn btn-navy btn-sm"
                        onClick={handleSaveNotes}
                        disabled={savingNotes}
                      >
                        {savingNotes ? 'Saving...' : 'Save Private Notes'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="modal-footer border-top px-4 py-3">
                <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setActiveApplicant(null)}>
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Schedule Interview Modal */}
      {showInterviewModal && activeApplicant && (
        <div className="modal show d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.65)', zIndex: 1070 }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content border-0 shadow-lg" style={{ borderRadius: '16px' }}>
              <div className="modal-header border-bottom px-4 py-3">
                <h5 className="modal-title fw-bold">
                  <i className="bi bi-calendar-event me-2 text-primary"></i>Schedule Interview
                </h5>
                <button type="button" className="btn-close" onClick={() => setShowInterviewModal(false)}></button>
              </div>

              <form onSubmit={handleScheduleInterview}>
                <div className="modal-body p-4">
                  <div className="mb-3">
                    <label className="form-label small fw-semibold">Candidate</label>
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      value={activeApplicant.seeker?.user?.fullName}
                      disabled
                    />
                  </div>

                  <div className="mb-3">
                    <label className="form-label small fw-semibold">Date & Time *</label>
                    <input
                      type="datetime-local"
                      className="form-control form-control-sm"
                      value={interviewForm.scheduledAt}
                      onChange={(e) => setInterviewForm({ ...interviewForm, scheduledAt: e.target.value })}
                      required
                    />
                  </div>

                  <div className="row g-2 mb-3">
                    <div className="col-6">
                      <label className="form-label small fw-semibold">Duration (Minutes)</label>
                      <input
                        type="number"
                        className="form-control form-control-sm"
                        value={interviewForm.durationMinutes}
                        onChange={(e) => setInterviewForm({ ...interviewForm, durationMinutes: e.target.value })}
                      />
                    </div>
                    <div className="col-6">
                      <label className="form-label small fw-semibold">Interview Format</label>
                      <select
                        className="form-select form-select-sm"
                        value={interviewForm.interviewType}
                        onChange={(e) => setInterviewForm({ ...interviewForm, interviewType: e.target.value })}
                      >
                        <option value="Online">Online Video Call</option>
                        <option value="In-Person">In-Person Office</option>
                        <option value="Phone">Phone Call</option>
                      </select>
                    </div>
                  </div>

                  <div className="mb-3">
                    <label className="form-label small fw-semibold">Meeting Link / Office Location *</label>
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      placeholder="e.g. https://meet.google.com/xyz or Office Address"
                      value={interviewForm.locationOrLink}
                      onChange={(e) => setInterviewForm({ ...interviewForm, locationOrLink: e.target.value })}
                      required
                    />
                  </div>

                  <div className="mb-3">
                    <label className="form-label small fw-semibold">Instructions for Candidate</label>
                    <textarea
                      className="form-control form-control-sm"
                      rows={2}
                      placeholder="e.g. Please bring a copy of your portfolio or prepare for system design."
                      value={interviewForm.notes}
                      onChange={(e) => setInterviewForm({ ...interviewForm, notes: e.target.value })}
                    />
                  </div>
                </div>

                <div className="modal-footer border-top px-4 py-3">
                  <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setShowInterviewModal(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-navy btn-sm px-4" disabled={scheduling}>
                    {scheduling ? 'Scheduling...' : 'Confirm & Send Invitation'}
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

export default EmployerApplicants;
