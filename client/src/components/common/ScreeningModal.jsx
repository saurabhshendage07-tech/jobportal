import React, { useState } from 'react';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import confetti from 'canvas-confetti';

const ScreeningModal = ({ show, onClose, job, userProfile, onApplied }) => {
  const [resumeOption, setResumeOption] = useState(userProfile?.resumeUrl ? 'saved' : 'upload');
  const [uploadedResumeUrl, setUploadedResumeUrl] = useState(null);
  const [uploadingResume, setUploadingResume] = useState(false);
  const [coverLetter, setCoverLetter] = useState('');
  const [answers, setAnswers] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const { success, error, warning } = useToast();

  if (!show || !job) return null;

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('resume', file);

    setUploadingResume(true);
    try {
      const res = await api.upload('/upload/resume', formData);
      if (res.success) {
        setUploadedResumeUrl(res.fileUrl);
        success('Resume uploaded successfully!');
      }
    } catch (err) {
      error(err.data?.message || 'Failed to upload resume.');
    } finally {
      setUploadingResume(false);
    }
  };

  const handleAnswerChange = (questionId, questionText, text) => {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: { questionId, questionText, answerText: text },
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const finalResume = resumeOption === 'saved' ? userProfile?.resumeUrl : uploadedResumeUrl;
    if (!finalResume) {
      warning('Please select or upload a resume to continue.');
      return;
    }

    // Validate required questions
    const requiredQuestions = job.screeningQuestions?.filter((q) => q.isRequired) || [];
    for (const q of requiredQuestions) {
      if (!answers[q.id] || !answers[q.id].answerText?.trim()) {
        warning(`Please answer the screening question: "${q.question}"`);
        return;
      }
    }

    const formattedAnswers = Object.values(answers);

    setSubmitting(true);
    try {
      const res = await api.post(`/seeker/jobs/${job.id}/apply`, {
        resumeUrl: finalResume,
        coverLetter,
        answers: formattedAnswers,
      });

      if (res.success) {
        // Trigger celebratory confetti
        try {
          confetti({
            particleCount: 80,
            spread: 70,
            origin: { y: 0.6 },
          });
        } catch (e) {}

        success('Application submitted successfully!');
        if (onApplied) onApplied(res.application);
        onClose();
      }
    } catch (err) {
      error(err.data?.message || 'Application submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal show d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.6)', zIndex: 1055 }}>
      <div className="modal-dialog modal-dialog-centered modal-lg">
        <div className="modal-content border-0 shadow-lg" style={{ borderRadius: '16px' }}>
          <div className="modal-header border-bottom px-4 py-3">
            <div>
              <h5 className="modal-title fw-bold">Apply for {job.title}</h5>
              <div className="text-muted small">{job.companyName} • {job.location}</div>
            </div>
            <button type="button" className="btn-close" onClick={onClose}></button>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="modal-body p-4" style={{ maxHeight: '70vh', overflowY: 'auto' }}>
              {/* Resume Selection */}
              <div className="mb-4">
                <label className="form-label fw-bold">Select Resume *</label>
                {userProfile?.resumeUrl && (
                  <div className="form-check mb-2">
                    <input
                      className="form-check-input"
                      type="radio"
                      name="resumeOption"
                      id="savedResume"
                      checked={resumeOption === 'saved'}
                      onChange={() => setResumeOption('saved')}
                    />
                    <label className="form-check-label d-flex align-items-center gap-2" htmlFor="savedResume">
                      <i className="bi bi-file-earmark-pdf-fill text-danger fs-5"></i>
                      <span>Use saved resume: <strong>{userProfile.resumeFileName || 'Profile_Resume.pdf'}</strong></span>
                    </label>
                  </div>
                )}

                <div className="form-check mb-2">
                  <input
                    className="form-check-input"
                    type="radio"
                    name="resumeOption"
                    id="newResume"
                    checked={resumeOption === 'upload'}
                    onChange={() => setResumeOption('upload')}
                  />
                  <label className="form-check-label" htmlFor="newResume">
                    Upload a custom resume for this application (PDF, DOCX)
                  </label>
                </div>

                {resumeOption === 'upload' && (
                  <div className="ms-4 mt-2">
                    <input
                      type="file"
                      className="form-control"
                      accept=".pdf,.doc,.docx"
                      onChange={handleFileUpload}
                      disabled={uploadingResume}
                    />
                    {uploadingResume && <small className="text-muted mt-1 d-block">Uploading resume document...</small>}
                    {uploadedResumeUrl && (
                      <small className="text-success fw-semibold mt-1 d-block">
                        <i className="bi bi-check-circle me-1"></i>Custom resume ready
                      </small>
                    )}
                  </div>
                )}
              </div>

              {/* Screening Questions */}
              {job.screeningQuestions && job.screeningQuestions.length > 0 && (
                <div className="mb-4">
                  <h6 className="fw-bold mb-3 border-bottom pb-2">Employer Screening Questions</h6>
                  {job.screeningQuestions.map((q, idx) => (
                    <div key={q.id} className="mb-3 bg-light p-3 rounded-3">
                      <label className="form-label fw-semibold small mb-1">
                        {idx + 1}. {q.question} {q.isRequired && <span className="text-danger">*</span>}
                      </label>

                      {q.questionType === 'yes_no' ? (
                        <div className="d-flex gap-4 mt-2">
                          <div className="form-check">
                            <input
                              className="form-check-input"
                              type="radio"
                              name={`q_${q.id}`}
                              id={`q_${q.id}_yes`}
                              value="Yes"
                              onChange={(e) => handleAnswerChange(q.id, q.question, e.target.value)}
                            />
                            <label className="form-check-label" htmlFor={`q_${q.id}_yes`}>Yes</label>
                          </div>
                          <div className="form-check">
                            <input
                              className="form-check-input"
                              type="radio"
                              name={`q_${q.id}`}
                              id={`q_${q.id}_no`}
                              value="No"
                              onChange={(e) => handleAnswerChange(q.id, q.question, e.target.value)}
                            />
                            <label className="form-check-label" htmlFor={`q_${q.id}_no`}>No</label>
                          </div>
                        </div>
                      ) : (
                        <textarea
                          className="form-control form-control-sm"
                          rows={2}
                          placeholder="Your answer..."
                          value={answers[q.id]?.answerText || ''}
                          onChange={(e) => handleAnswerChange(q.id, q.question, e.target.value)}
                          required={q.isRequired}
                        />
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Cover Letter */}
              <div className="mb-3">
                <label className="form-label fw-semibold small">Cover Letter (Optional)</label>
                <textarea
                  className="form-control"
                  rows={4}
                  placeholder="Share why you are an excellent fit for this role, relevant achievements, or availability..."
                  value={coverLetter}
                  onChange={(e) => setCoverLetter(e.target.value)}
                />
              </div>
            </div>

            <div className="modal-footer border-top px-4 py-3">
              <button type="button" className="btn btn-outline-secondary" onClick={onClose} disabled={submitting}>
                Cancel
              </button>
              <button type="submit" className="btn btn-navy" disabled={submitting}>
                {submitting ? (
                  <>
                    <span className="spinner-border spinner-border-sm me-2"></span>Submitting...
                  </>
                ) : (
                  <>
                    <i className="bi bi-send-fill me-1"></i>Submit Application
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default ScreeningModal;
