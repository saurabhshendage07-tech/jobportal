import React, { useState, useEffect } from 'react';
import DashboardLayout from '../../components/common/DashboardLayout';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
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

const EmployerProfile = () => {
  const { user, refreshUser } = useAuth();
  const { success, error, warning } = useToast();

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  // Form Fields
  const [companyName, setCompanyName] = useState('');
  const [businessEmail, setBusinessEmail] = useState('');
  const [businessPhone, setBusinessPhone] = useState('');
  const [website, setWebsite] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [industry, setIndustry] = useState('');
  const [companySize, setCompanySize] = useState('');
  const [description, setDescription] = useState('');
  const [fullName, setFullName] = useState('');

  // Verification Docs Form
  const [gstNumber, setGstNumber] = useState('');
  const [cinNumber, setCinNumber] = useState('');
  const [panNumber, setPanNumber] = useState('');
  const [submittingDocs, setSubmittingDocs] = useState(false);

  const fetchProfile = async () => {
    try {
      const res = await api.get('/employer/profile');
      if (res.success) {
        const emp = res.profile;
        setProfile(emp);
        setCompanyName(emp.companyName || '');
        setBusinessEmail(emp.businessEmail || '');
        setBusinessPhone(emp.businessPhone || '');
        setWebsite(emp.website || '');
        setAddress(emp.address || '');
        setCity(emp.city || '');
        setIndustry(emp.industry || 'Technology');
        setCompanySize(emp.companySize || '11-50 employees');
        setDescription(emp.description || '');
        setFullName(emp.user?.fullName || '');
      }
    } catch (err) {
      console.error('Error fetching employer profile:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, []);

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.put('/employer/profile', {
        companyName,
        businessEmail,
        businessPhone,
        website,
        address,
        city,
        industry,
        companySize,
        description,
        fullName,
      });

      if (res.success) {
        success('Company profile updated successfully!');
        setProfile(res.profile);
        refreshUser();
      }
    } catch (err) {
      error('Failed to update company profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleLogoUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('logo', file);

    setUploadingLogo(true);
    try {
      const res = await api.upload('/upload/logo', formData);
      if (res.success) {
        success('Company logo uploaded!');
        fetchProfile();
      }
    } catch (err) {
      error(err.data?.message || 'Logo upload failed.');
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSubmitDocs = async (e) => {
    e.preventDefault();
    if (!gstNumber && !panNumber && !cinNumber) {
      warning('Please enter at least one business registration document number.');
      return;
    }

    setSubmittingDocs(true);
    try {
      const res = await api.post('/employer/verify-docs', {
        documentsInfo: {
          gst: gstNumber,
          cin: cinNumber,
          pan: panNumber,
          submittedAt: new Date().toISOString(),
        },
      });

      if (res.success) {
        success(res.message);
        fetchProfile();
      }
    } catch (err) {
      error('Failed to submit verification documents.');
    } finally {
      setSubmittingDocs(false);
    }
  };

  return (
    <DashboardLayout title="Company Profile & Business Verification" navItems={employerNavItems}>
      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-primary" role="status"></div>
        </div>
      ) : (
        <div className="row g-4">
          {/* Main Profile Form */}
          <div className="col-lg-8">
            <div className="card p-4 border-0 shadow-sm mb-4">
              <h5 className="fw-bold mb-3 border-bottom pb-2">Company Brand & Business Profile</h5>
              <form onSubmit={handleProfileSave}>
                <div className="row g-3 mb-3">
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold">Company Name *</label>
                    <input
                      type="text"
                      className="form-control"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold">Authorized Representative Name</label>
                    <input
                      type="text"
                      className="form-control"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                    />
                  </div>
                </div>

                <div className="row g-3 mb-3">
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold">Business Email</label>
                    <input
                      type="email"
                      className="form-control"
                      value={businessEmail}
                      onChange={(e) => setBusinessEmail(e.target.value)}
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold">Business Phone</label>
                    <input
                      type="tel"
                      className="form-control"
                      value={businessPhone}
                      onChange={(e) => setBusinessPhone(e.target.value)}
                    />
                  </div>
                </div>

                <div className="row g-3 mb-3">
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold">Website URL</label>
                    <input
                      type="url"
                      className="form-control"
                      placeholder="https://company.example.com"
                      value={website}
                      onChange={(e) => setWebsite(e.target.value)}
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold">Operating City / Region</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="e.g. Bengaluru, Karnataka"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                    />
                  </div>
                </div>

                <div className="row g-3 mb-3">
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold">Industry</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="e.g. Information Technology"
                      value={industry}
                      onChange={(e) => setIndustry(e.target.value)}
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold">Company Size</label>
                    <select
                      className="form-select"
                      value={companySize}
                      onChange={(e) => setCompanySize(e.target.value)}
                    >
                      <option value="1-10 employees">1-10 employees</option>
                      <option value="11-50 employees">11-50 employees</option>
                      <option value="51-200 employees">51-200 employees</option>
                      <option value="200-500 employees">200-500 employees</option>
                      <option value="500+ employees">500+ employees</option>
                    </select>
                  </div>
                </div>

                <div className="mb-3">
                  <label className="form-label small fw-semibold">Registered Office Address</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Floor, Tech Park, Street Address"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                  />
                </div>

                <div className="mb-4">
                  <label className="form-label small fw-semibold">About the Company / Employer Bio</label>
                  <textarea
                    className="form-control"
                    rows={4}
                    placeholder="Describe your company culture, technology stack, mission, and benefits..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </div>

                <button type="submit" className="btn btn-navy px-4" disabled={saving}>
                  {saving ? 'Saving...' : 'Save Profile Details'}
                </button>
              </form>
            </div>
          </div>

          {/* Right Column: Logo & Verification */}
          <div className="col-lg-4">
            {/* Logo Upload Card */}
            <div className="card p-4 border-0 shadow-sm mb-4 text-center">
              <h5 className="fw-bold mb-3 border-bottom pb-2 text-start">Company Logo</h5>
              <div
                className="mx-auto mb-3"
                style={{
                  width: '80px',
                  height: '80px',
                  borderRadius: '16px',
                  backgroundColor: '#0f2a4a',
                  color: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '2rem',
                  fontWeight: 'bold',
                }}
              >
                {companyName ? companyName.charAt(0) : 'C'}
              </div>

              <label className="form-label small fw-semibold">Upload Brand Logo</label>
              <input
                type="file"
                className="form-control form-control-sm"
                accept=".jpg,.jpeg,.png,.webp"
                onChange={handleLogoUpload}
                disabled={uploadingLogo}
              />
              {uploadingLogo && <small className="text-muted mt-1 d-block">Uploading logo...</small>}
              <small className="text-muted mt-2 d-block" style={{ fontSize: '0.75rem' }}>
                JPG, PNG, or WEBP (Max 5MB).
              </small>
            </div>

            {/* Business Verification Card */}
            <div className="card p-4 border-0 shadow-sm">
              <div className="d-flex justify-content-between align-items-center mb-3 border-bottom pb-2">
                <h5 className="fw-bold mb-0">Business Verification</h5>
                {profile?.verificationStatus === 'APPROVED' ? (
                  <span className="badge bg-success">Verified</span>
                ) : profile?.verificationStatus === 'REJECTED' ? (
                  <span className="badge bg-danger">Rejected</span>
                ) : (
                  <span className="badge bg-warning text-dark">Pending</span>
                )}
              </div>

              {profile?.verificationStatus === 'APPROVED' ? (
                <div className="alert alert-success small mb-0">
                  <i className="bi bi-patch-check-fill me-1"></i>Your business documents have been verified by administration. The verified employer badge is active across all your job postings.
                </div>
              ) : (
                <form onSubmit={handleSubmitDocs}>
                  <p className="text-muted small mb-3">
                    Submit corporate identification numbers for administrator review to receive the verified employer trust badge.
                  </p>

                  <div className="mb-2">
                    <label className="form-label small fw-semibold">GSTIN / Tax ID</label>
                    <input
                      type="text"
                      className="form-control form-control-sm text-uppercase"
                      placeholder="e.g. 29ABCDE1234F1Z5"
                      value={gstNumber}
                      onChange={(e) => setGstNumber(e.target.value)}
                    />
                  </div>

                  <div className="mb-2">
                    <label className="form-label small fw-semibold">Corporate CIN Number</label>
                    <input
                      type="text"
                      className="form-control form-control-sm text-uppercase"
                      placeholder="e.g. U72200KA2020PTC123456"
                      value={cinNumber}
                      onChange={(e) => setCinNumber(e.target.value)}
                    />
                  </div>

                  <div className="mb-3">
                    <label className="form-label small fw-semibold">Company PAN</label>
                    <input
                      type="text"
                      className="form-control form-control-sm text-uppercase"
                      placeholder="e.g. ABCDE1234F"
                      value={panNumber}
                      onChange={(e) => setPanNumber(e.target.value)}
                    />
                  </div>

                  <button type="submit" className="btn btn-outline-navy btn-sm w-100" disabled={submittingDocs}>
                    {submittingDocs ? 'Submitting...' : 'Submit Verification Docs'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
};

export default EmployerProfile;
