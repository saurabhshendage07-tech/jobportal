import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import DashboardLayout from '../../components/common/DashboardLayout';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { seekerNavItems } from './seekerNavItems';

const SeekerProfile = () => {
  const { user, refreshUser } = useAuth();
  const { success, error, warning } = useToast();

  const [profile, setProfile] = useState(null);
  const [applications, setApplications] = useState([]);
  const [interviews, setInterviews] = useState([]);
  const [postedJobs, setPostedJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Form Fields
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [headline, setHeadline] = useState('');
  const [bio, setBio] = useState('');
  const [location, setLocation] = useState('');
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [preferredCategory, setPreferredCategory] = useState('');
  const [expectedSalary, setExpectedSalary] = useState('');
  const [employmentPreference, setEmploymentPreference] = useState('');

  // Resume Upload
  const [uploadingResume, setUploadingResume] = useState(false);

  // Education Modal
  const [showEduModal, setShowEduModal] = useState(false);
  const [eduForm, setEduForm] = useState({ institution: '', degree: '', fieldOfStudy: '', startDate: '', endDate: '', isCurrent: false });

  // Experience Modal
  const [showExpModal, setShowExpModal] = useState(false);
  const [expForm, setExpForm] = useState({ company: '', position: '', location: '', startDate: '', endDate: '', isCurrent: false, description: '' });

  // Skill Input
  const [newSkill, setNewSkill] = useState('');
  const [newSkillLevel, setNewSkillLevel] = useState('Intermediate');

  const fetchProfile = async () => {
    try {
      const res = await api.get('/seeker/profile');
      if (res.success) {
        setProfile(res.profile);
        setFullName(res.profile.user?.fullName || '');
        setPhone(res.profile.user?.phone || '');
        setHeadline(res.profile.headline || '');
        setBio(res.profile.bio || '');
        setLocation(res.profile.location || '');
        setPortfolioUrl(res.profile.portfolioUrl || '');
        setPreferredCategory(res.profile.preferredCategory || '');
        setExpectedSalary(res.profile.expectedSalary ? res.profile.expectedSalary.toString() : '');
        setEmploymentPreference(res.profile.employmentPreference || '');
      }
    } catch (err) {
      console.error('Error fetching profile:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
    Promise.all([
      api.get('/seeker/applications').catch(() => ({ success: false })),
      api.get('/seeker/interviews').catch(() => ({ success: false })),
      api.get('/jobs/search?limit=6').catch(() => ({ success: false })),
    ]).then(([appRes, intRes, jobsRes]) => {
      if (appRes.success && Array.isArray(appRes.data)) setApplications(appRes.data);
      if (intRes.success && Array.isArray(intRes.data)) setInterviews(intRes.data);
      if (jobsRes.success && Array.isArray(jobsRes.data)) setPostedJobs(jobsRes.data);
    });
  }, []);

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.put('/seeker/profile', {
        fullName,
        phone,
        headline,
        bio,
        location,
        portfolioUrl,
        preferredCategory,
        expectedSalary: expectedSalary ? parseInt(expectedSalary, 10) : undefined,
        employmentPreference,
      });

      if (res.success) {
        success('Profile updated successfully!');
        setProfile(res.profile);
        refreshUser();
      }
    } catch (err) {
      error('Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleResumeUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('resume', file);

    setUploadingResume(true);
    try {
      const res = await api.upload('/upload/resume', formData);
      if (res.success) {
        success('Resume uploaded and attached to profile!');
        fetchProfile();
      }
    } catch (err) {
      error(err.data?.message || 'Resume upload failed.');
    } finally {
      setUploadingResume(false);
    }
  };

  const handleAddEducation = async (e) => {
    e.preventDefault();
    if (!eduForm.institution || !eduForm.degree || !eduForm.startDate) {
      warning('Please enter institution, degree, and start date.');
      return;
    }

    try {
      const res = await api.post('/seeker/education', eduForm);
      if (res.success) {
        success('Education record added.');
        setShowEduModal(false);
        setEduForm({ institution: '', degree: '', fieldOfStudy: '', startDate: '', endDate: '', isCurrent: false });
        fetchProfile();
      }
    } catch (err) {
      error('Failed to add education.');
    }
  };

  const handleDeleteEducation = async (id) => {
    try {
      await api.delete(`/seeker/education/${id}`);
      success('Education record deleted.');
      fetchProfile();
    } catch (err) {
      error('Failed to remove education.');
    }
  };

  const handleAddExperience = async (e) => {
    e.preventDefault();
    if (!expForm.company || !expForm.position || !expForm.startDate) {
      warning('Please enter company, position, and start date.');
      return;
    }

    try {
      const res = await api.post('/seeker/experience', expForm);
      if (res.success) {
        success('Work experience record added.');
        setShowExpModal(false);
        setExpForm({ company: '', position: '', location: '', startDate: '', endDate: '', isCurrent: false, description: '' });
        fetchProfile();
      }
    } catch (err) {
      error('Failed to add work experience.');
    }
  };

  const handleDeleteExperience = async (id) => {
    try {
      await api.delete(`/seeker/experience/${id}`);
      success('Experience record deleted.');
      fetchProfile();
    } catch (err) {
      error('Failed to remove experience.');
    }
  };

  const handleAddSkill = async (e) => {
    e.preventDefault();
    if (!newSkill.trim()) return;

    try {
      const res = await api.post('/seeker/skills', { name: newSkill.trim(), level: newSkillLevel });
      if (res.success) {
        setNewSkill('');
        fetchProfile();
      }
    } catch (err) {
      error('Failed to add skill.');
    }
  };

  const handleDeleteSkill = async (id) => {
    try {
      await api.delete(`/seeker/skills/${id}`);
      fetchProfile();
    } catch (err) {
      error('Failed to delete skill.');
    }
  };

  return (
    <DashboardLayout title="Candidate Profile & Credentials" navItems={seekerNavItems}>
      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-primary" role="status"></div>
        </div>
      ) : (
        <div className="row g-4">
          {/* Main Profile Form */}
          <div className="col-lg-8">
            <div className="card p-4 border-0 shadow-sm mb-4">
              <h5 className="fw-bold mb-3 border-bottom pb-2">Personal & Professional Info</h5>
              <form onSubmit={handleProfileSave}>
                <div className="row g-3 mb-3">
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold">Full Name</label>
                    <input
                      type="text"
                      className="form-control"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold">Contact Phone</label>
                    <input
                      type="tel"
                      className="form-control"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </div>
                </div>

                <div className="mb-3">
                  <label className="form-label small fw-semibold">Professional Headline</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="e.g. Senior Full Stack Engineer | React & Node.js Specialist"
                    value={headline}
                    onChange={(e) => setHeadline(e.target.value)}
                  />
                  <small className="text-muted">A clear summary headline helps recruiters find your profile in searches.</small>
                </div>

                <div className="mb-3">
                  <label className="form-label small fw-semibold">Professional Summary / Bio</label>
                  <textarea
                    className="form-control"
                    rows={4}
                    placeholder="Describe your career achievements, technical core competencies, and career goals..."
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                  />
                </div>

                <div className="row g-3 mb-3">
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold">Current Location / City</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="e.g. Bengaluru, Karnataka"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold">Expected Annual Salary (INR)</label>
                    <input
                      type="number"
                      className="form-control"
                      placeholder="e.g. 1800000"
                      value={expectedSalary}
                      onChange={(e) => setExpectedSalary(e.target.value)}
                    />
                  </div>
                </div>

                <div className="row g-3 mb-4">
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold">Preferred Workplace Mode</label>
                    <select
                      className="form-select"
                      value={employmentPreference}
                      onChange={(e) => setEmploymentPreference(e.target.value)}
                    >
                      <option value="">Any</option>
                      <option value="Remote / Work from Home">Remote / Work from Home</option>
                      <option value="Hybrid">Hybrid</option>
                      <option value="Onsite">Onsite</option>
                    </select>
                  </div>
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold">Portfolio / GitHub / LinkedIn URL</label>
                    <input
                      type="url"
                      className="form-control"
                      placeholder="https://github.com/your-username"
                      value={portfolioUrl}
                      onChange={(e) => setPortfolioUrl(e.target.value)}
                    />
                  </div>
                </div>

                <button type="submit" className="btn btn-navy px-4" disabled={saving}>
                  {saving ? 'Saving Changes...' : 'Save Profile Details'}
                </button>
              </form>
            </div>

            {/* Work Experiences */}
            <div className="card p-4 border-0 shadow-sm mb-4">
              <div className="d-flex justify-content-between align-items-center mb-3 border-bottom pb-2">
                <h5 className="fw-bold mb-0">Work Experience</h5>
                <button className="btn btn-sm btn-outline-navy" onClick={() => setShowExpModal(true)}>
                  <i className="bi bi-plus-circle me-1"></i>Add Experience
                </button>
              </div>

              {profile?.experiences && profile.experiences.length > 0 ? (
                <div className="d-flex flex-column gap-3">
                  {profile.experiences.map((exp) => (
                    <div key={exp.id} className="p-3 bg-light rounded-3 d-flex justify-content-between align-items-start">
                      <div>
                        <h6 className="fw-bold mb-1">{exp.position}</h6>
                        <div className="text-muted small">
                          <strong>{exp.company}</strong> {exp.location && `• ${exp.location}`} • {exp.startDate} - {exp.isCurrent ? 'Present' : exp.endDate}
                        </div>
                        {exp.description && <p className="small text-muted mt-2 mb-0">{exp.description}</p>}
                      </div>
                      <button
                        className="btn btn-sm btn-link text-danger p-0"
                        onClick={() => handleDeleteExperience(exp.id)}
                        title="Delete Experience"
                      >
                        <i className="bi bi-trash"></i>
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-muted small mb-0">No professional experience records added yet.</p>
              )}
            </div>

            {/* Educations */}
            <div className="card p-4 border-0 shadow-sm">
              <div className="d-flex justify-content-between align-items-center mb-3 border-bottom pb-2">
                <h5 className="fw-bold mb-0">Education History</h5>
                <button className="btn btn-sm btn-outline-navy" onClick={() => setShowEduModal(true)}>
                  <i className="bi bi-plus-circle me-1"></i>Add Education
                </button>
              </div>

              {profile?.educations && profile.educations.length > 0 ? (
                <div className="d-flex flex-column gap-3">
                  {profile.educations.map((edu) => (
                    <div key={edu.id} className="p-3 bg-light rounded-3 d-flex justify-content-between align-items-start">
                      <div>
                        <h6 className="fw-bold mb-1">{edu.degree}</h6>
                        <div className="text-muted small">
                          <strong>{edu.institution}</strong> {edu.fieldOfStudy && `• ${edu.fieldOfStudy}`} • {edu.startDate} - {edu.isCurrent ? 'Present' : edu.endDate}
                        </div>
                      </div>
                      <button
                        className="btn btn-sm btn-link text-danger p-0"
                        onClick={() => handleDeleteEducation(edu.id)}
                        title="Delete Education"
                      >
                        <i className="bi bi-trash"></i>
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-muted small mb-0">No education history added yet.</p>
              )}
            </div>
          </div>

          {/* Right Column: Resume & Skills */}
          <div className="col-lg-4">
            {/* Resume Upload Card */}
            <div className="card p-4 border-0 shadow-sm mb-4">
              <h5 className="fw-bold mb-3 border-bottom pb-2">Resume Document</h5>

              {profile?.resumeUrl ? (
                <div className="p-3 bg-light rounded-3 mb-3 border d-flex align-items-center gap-3">
                  <i className="bi bi-file-earmark-pdf-fill text-danger fs-2"></i>
                  <div className="flex-grow-1 text-truncate">
                    <strong className="d-block text-truncate small">{profile.resumeFileName || 'Resume.pdf'}</strong>
                    <span className="badge bg-success" style={{ fontSize: '0.65rem' }}>Active Resume</span>
                  </div>
                  <a
                    href={`http://localhost:5000${profile.resumeUrl}`}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-sm btn-outline-primary"
                    title="View Resume"
                  >
                    <i className="bi bi-eye"></i>
                  </a>
                </div>
              ) : (
                <div className="alert alert-warning small mb-3">
                  <i className="bi bi-exclamation-triangle me-1"></i>You haven't uploaded a resume yet.
                </div>
              )}

              <label className="form-label small fw-semibold">Upload New Resume (PDF, DOCX)</label>
              <input
                type="file"
                className="form-control form-control-sm"
                accept=".pdf,.doc,.docx"
                onChange={handleResumeUpload}
                disabled={uploadingResume}
              />
              {uploadingResume && <small className="text-muted mt-1 d-block">Uploading resume...</small>}
              <small className="text-muted mt-2 d-block" style={{ fontSize: '0.75rem' }}>
                Max file size: 10MB. Accepted formats: PDF, DOC, DOCX.
              </small>
            </div>

            {/* Skills Card */}
            <div className="card p-4 border-0 shadow-sm mb-4">
              <h5 className="fw-bold mb-3 border-bottom pb-2">Skills & Technologies</h5>

              {/* Add Skill Form */}
              <form onSubmit={handleAddSkill} className="mb-3">
                <div className="input-group mb-2">
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    placeholder="e.g. React.js, Python"
                    value={newSkill}
                    onChange={(e) => setNewSkill(e.target.value)}
                  />
                  <button type="submit" className="btn btn-navy btn-sm">
                    Add
                  </button>
                </div>
                <select
                  className="form-select form-select-sm"
                  value={newSkillLevel}
                  onChange={(e) => setNewSkillLevel(e.target.value)}
                >
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                  <option value="Expert">Expert</option>
                </select>
              </form>

              {/* Skills Tags */}
              <div className="d-flex flex-wrap gap-2">
                {profile?.skills && profile.skills.length > 0 ? (
                  profile.skills.map((sk) => (
                    <span
                      key={sk.id}
                      className="badge bg-light text-navy border px-2 py-2 d-inline-flex align-items-center gap-2 small"
                    >
                      <span>{sk.name}</span>
                      <small className="text-muted" style={{ fontSize: '0.7rem' }}>({sk.level})</small>
                      <button
                        type="button"
                        className="btn-close"
                        style={{ fontSize: '0.5rem' }}
                        onClick={() => handleDeleteSkill(sk.id)}
                        aria-label="Remove skill"
                      ></button>
                    </span>
                  ))
                ) : (
                  <p className="text-muted small">No skills added yet.</p>
                )}
              </div>
            </div>
          </div>

          {/* Scheduled Interviews & Application Status Inside Seeker Profile */}
          <div className="col-12">
            <div className="card p-4 border-0 shadow-sm mb-2">
              <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
                <div>
                  <h5 className="fw-bold mb-1">Application Status & Scheduled Interviews</h5>
                  <p className="text-muted small mb-0">
                    Live hiring updates and interview schedules shared by job posters.
                  </p>
                </div>
                <div className="d-flex gap-2">
                  <Link to="/seeker/applications" className="btn btn-outline-navy btn-sm">
                    Applied Jobs ({applications.length})
                  </Link>
                  <Link to="/seeker/interviews" className="btn btn-navy btn-sm">
                    Interviews ({interviews.length})
                  </Link>
                </div>
              </div>

              {interviews.length > 0 && (
                <div className="mb-4">
                  <h6 className="fw-bold small text-uppercase text-primary mb-2">
                    <i className="bi bi-calendar-check me-1"></i>Scheduled Interviews
                  </h6>
                  <div className="row g-3">
                    {interviews.map((int) => {
                      const isLink = /^https?:\/\//i.test(String(int.locationOrLink || '').trim());
                      return (
                        <div key={int.id} className="col-md-6">
                          <div className="p-3 rounded-3 border border-info bg-light h-100">
                            <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                              <div>
                                <div className="small text-muted fw-semibold">{int.application?.job?.companyName}</div>
                                <h6 className="fw-bold mb-0">{int.application?.job?.title}</h6>
                              </div>
                              <span className="badge bg-info text-dark">{int.interviewType || 'Online'}</span>
                            </div>
                            <div className="small text-primary fw-semibold mb-1">
                              <i className="bi bi-calendar-event me-1"></i>
                              {new Date(int.scheduledAt).toLocaleString()} ({int.durationMinutes || 45} min)
                            </div>
                            {int.notes && (
                              <div className="small text-muted mb-2">{int.notes}</div>
                            )}
                            {isLink ? (
                              <a
                                href={int.locationOrLink}
                                target="_blank"
                                rel="noreferrer"
                                className="btn btn-navy btn-sm"
                              >
                                <i className="bi bi-camera-video me-1"></i>Join Interview Link
                              </a>
                            ) : (
                              <div className="small text-muted">
                                <i className="bi bi-geo-alt me-1"></i>Venue: <strong>{int.locationOrLink}</strong>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <h6 className="fw-bold small text-uppercase text-muted mb-2">Your Applications & Current Status</h6>
              {applications.length === 0 ? (
                <div className="text-muted small py-2">You haven't applied to any posted jobs yet.</div>
              ) : (
                <div className="row g-2">
                  {applications.map((app) => {
                    const iv = app.interview || app.interviewDetails;
                    const statusBadge =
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
                                : 'badge-soft-primary';

                    return (
                      <div key={app.id} className="col-md-6">
                        <div className="p-3 border rounded-3 bg-white d-flex flex-column justify-content-between gap-2 h-100">
                          <div className="d-flex justify-content-between align-items-start gap-2">
                            <div>
                              <div className="fw-bold">{app.job?.title}</div>
                              <small className="text-muted">{app.job?.companyName}</small>
                            </div>
                            <span className={`badge ${statusBadge}`}>
                              {(app.status || 'APPLIED').replace(/_/g, ' ')}
                            </span>
                          </div>
                          {iv?.scheduledAt && (
                            <div className="small text-info fw-semibold">
                              <i className="bi bi-calendar-event me-1"></i>
                              Interview: {new Date(iv.scheduledAt).toLocaleString()}
                            </div>
                          )}
                          <div className="d-flex justify-content-between align-items-center pt-1 border-top">
                            <small className="text-muted">Applied {new Date(app.createdAt).toLocaleDateString()}</small>
                            <Link to="/seeker/applications" className="small fw-semibold text-decoration-none">
                              View Status Details <i className="bi bi-arrow-right"></i>
                            </Link>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Posted Jobs Visible Inside Seeker Profile */}
          <div className="col-12">
            <div className="card p-4 border-0 shadow-sm">
              <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
                <div>
                  <h5 className="fw-bold mb-1">Posted Jobs Available For You</h5>
                  <p className="text-muted small mb-0">
                    All employer-posted vacancies are visible here inside your Seeker profile.
                  </p>
                </div>
                <Link to="/seeker/jobs" className="btn btn-navy btn-sm">
                  View All Posted Jobs <i className="bi bi-arrow-right ms-1"></i>
                </Link>
              </div>

              {postedJobs.length === 0 ? (
                <div className="text-muted small py-3 text-center">No active posted jobs found right now.</div>
              ) : (
                <div className="row g-3">
                  {postedJobs.map((job) => (
                    <div key={job.id} className="col-md-4">
                      <div className="p-3 border rounded-3 bg-light h-100 d-flex flex-column justify-content-between gap-2">
                        <div>
                          <div className="small text-muted fw-semibold">{job.companyName}</div>
                          <h6 className="fw-bold mb-1">{job.title}</h6>
                          <div className="d-flex flex-wrap gap-1 mt-1">
                            <span className="badge bg-white text-muted border">{job.location}</span>
                            <span className="badge badge-soft-primary">{job.workplaceType || 'ONSITE'}</span>
                          </div>
                        </div>
                        <Link to={`/jobs/${job.id}`} className="btn btn-outline-navy btn-sm w-100 mt-2">
                          View Details & Apply
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Add Education Modal */}
      {showEduModal && (
        <div className="modal show d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1060 }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content border-0 shadow-lg" style={{ borderRadius: '16px' }}>
              <div className="modal-header border-bottom px-4 py-3">
                <h5 className="modal-title fw-bold">Add Education</h5>
                <button type="button" className="btn-close" onClick={() => setShowEduModal(false)}></button>
              </div>
              <form onSubmit={handleAddEducation}>
                <div className="modal-body p-4">
                  <div className="mb-3">
                    <label className="form-label small fw-semibold">Institution / University *</label>
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      placeholder="e.g. National Institute of Technology"
                      value={eduForm.institution}
                      onChange={(e) => setEduForm({ ...eduForm, institution: e.target.value })}
                      required
                    />
                  </div>
                  <div className="mb-3">
                    <label className="form-label small fw-semibold">Degree / Certification *</label>
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      placeholder="e.g. B.Tech in Computer Science"
                      value={eduForm.degree}
                      onChange={(e) => setEduForm({ ...eduForm, degree: e.target.value })}
                      required
                    />
                  </div>
                  <div className="row g-2 mb-3">
                    <div className="col-6">
                      <label className="form-label small fw-semibold">Start Year *</label>
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="2018"
                        value={eduForm.startDate}
                        onChange={(e) => setEduForm({ ...eduForm, startDate: e.target.value })}
                        required
                      />
                    </div>
                    <div className="col-6">
                      <label className="form-label small fw-semibold">End Year</label>
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="2022"
                        value={eduForm.endDate}
                        onChange={(e) => setEduForm({ ...eduForm, endDate: e.target.value })}
                      />
                    </div>
                  </div>
                </div>
                <div className="modal-footer border-top px-4 py-3">
                  <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setShowEduModal(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-navy btn-sm">
                    Save Education
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Add Experience Modal */}
      {showExpModal && (
        <div className="modal show d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1060 }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content border-0 shadow-lg" style={{ borderRadius: '16px' }}>
              <div className="modal-header border-bottom px-4 py-3">
                <h5 className="modal-title fw-bold">Add Work Experience</h5>
                <button type="button" className="btn-close" onClick={() => setShowExpModal(false)}></button>
              </div>
              <form onSubmit={handleAddExperience}>
                <div className="modal-body p-4">
                  <div className="mb-3">
                    <label className="form-label small fw-semibold">Company Name *</label>
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      placeholder="e.g. Google India"
                      value={expForm.company}
                      onChange={(e) => setExpForm({ ...expForm, company: e.target.value })}
                      required
                    />
                  </div>
                  <div className="mb-3">
                    <label className="form-label small fw-semibold">Job Title / Designation *</label>
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      placeholder="e.g. Senior Software Engineer"
                      value={expForm.position}
                      onChange={(e) => setExpForm({ ...expForm, position: e.target.value })}
                      required
                    />
                  </div>
                  <div className="row g-2 mb-3">
                    <div className="col-6">
                      <label className="form-label small fw-semibold">Start Date *</label>
                      <input
                        type="month"
                        className="form-control form-control-sm"
                        value={expForm.startDate}
                        onChange={(e) => setExpForm({ ...expForm, startDate: e.target.value })}
                        required
                      />
                    </div>
                    <div className="col-6">
                      <label className="form-label small fw-semibold">End Date</label>
                      <input
                        type="month"
                        className="form-control form-control-sm"
                        value={expForm.endDate}
                        onChange={(e) => setExpForm({ ...expForm, endDate: e.target.value })}
                        disabled={expForm.isCurrent}
                      />
                    </div>
                  </div>
                  <div className="form-check mb-3">
                    <input
                      className="form-check-input"
                      type="checkbox"
                      id="currentJobCheck"
                      checked={expForm.isCurrent}
                      onChange={(e) => setExpForm({ ...expForm, isCurrent: e.target.checked })}
                    />
                    <label className="form-check-label small" htmlFor="currentJobCheck">
                      I currently work in this role
                    </label>
                  </div>
                  <div className="mb-3">
                    <label className="form-label small fw-semibold">Description of Responsibilities</label>
                    <textarea
                      className="form-control form-control-sm"
                      rows={3}
                      placeholder="Summary of responsibilities and achievements..."
                      value={expForm.description}
                      onChange={(e) => setExpForm({ ...expForm, description: e.target.value })}
                    />
                  </div>
                </div>
                <div className="modal-footer border-top px-4 py-3">
                  <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setShowExpModal(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-navy btn-sm">
                    Save Experience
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

export default SeekerProfile;
