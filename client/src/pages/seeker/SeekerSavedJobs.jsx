import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import DashboardLayout from '../../components/common/DashboardLayout';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { seekerNavItems } from './seekerNavItems';

const SeekerSavedJobs = () => {
  const [savedJobs, setSavedJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const { success, error } = useToast();

  const fetchSaved = async () => {
    try {
      const res = await api.get('/seeker/saved-jobs');
      if (res.success) {
        setSavedJobs(res.data);
      }
    } catch (err) {
      console.error('Error fetching saved jobs:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSaved();
  }, []);

  const handleRemove = async (jobId) => {
    try {
      const res = await api.post(`/seeker/jobs/${jobId}/save`);
      if (res.success) {
        success('Job removed from saved bookmarks.');
        setSavedJobs((prev) => prev.filter((j) => j.id !== jobId));
      }
    } catch (err) {
      error('Failed to remove bookmark.');
    }
  };

  return (
    <DashboardLayout title="Saved Job Bookmarks" navItems={seekerNavItems}>
      <div className="card p-4 border-0 shadow-sm">
        <h5 className="fw-bold mb-1">Bookmarked Opportunities</h5>
        <p className="text-muted small mb-4">Saved jobs you can review and apply to at your convenience.</p>

        {loading ? (
          <div className="text-center py-5">
            <div className="spinner-border text-primary" role="status"></div>
          </div>
        ) : savedJobs.length === 0 ? (
          <div className="text-center py-5 text-muted">
            <i className="bi bi-bookmark-heart fs-1 mb-2 d-block"></i>
            <h6>No saved jobs yet</h6>
            <p className="small mb-3">Save interesting opportunities while browsing to apply later.</p>
            <Link to="/jobs" className="btn btn-navy btn-sm">
              Discover Jobs
            </Link>
          </div>
        ) : (
          <div className="row g-3">
            {savedJobs.map((job) => (
              <div key={job.id} className="col-12">
                <div className="card p-4 border d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3">
                  <div>
                    <div className="d-flex align-items-center gap-2 mb-1">
                      <span className="fw-semibold text-muted small">{job.companyName}</span>
                      {job.employer?.verificationStatus === 'APPROVED' && (
                        <i className="bi bi-patch-check-fill text-primary" title="Verified Employer"></i>
                      )}
                    </div>
                    <h5 className="fw-bold mb-2">{job.title}</h5>
                    <div className="d-flex flex-wrap gap-2">
                      <span className="badge badge-soft-secondary">
                        <i className="bi bi-geo-alt me-1"></i>{job.location}
                      </span>
                      <span className="badge badge-soft-info">
                        <i className="bi bi-clock me-1"></i>{job.employmentType?.replace('_', ' ')}
                      </span>
                      <span className="badge badge-soft-primary">
                        <i className="bi bi-laptop me-1"></i>{job.workplaceType}
                      </span>
                    </div>
                  </div>

                  <div className="d-flex align-items-center gap-2">
                    <button
                      className="btn btn-sm btn-outline-danger"
                      onClick={() => handleRemove(job.id)}
                      title="Remove from saved"
                    >
                      <i className="bi bi-trash me-1"></i>Remove
                    </button>
                    <Link to={`/jobs/${job.id}`} className="btn btn-sm btn-navy px-3">
                      View & Apply <i className="bi bi-arrow-right ms-1"></i>
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default SeekerSavedJobs;
