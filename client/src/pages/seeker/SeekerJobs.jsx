import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import DashboardLayout from '../../components/common/DashboardLayout';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { seekerNavItems } from './seekerNavItems';

const SeekerJobs = () => {
  const { success, error } = useToast();

  const [jobs, setJobs] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ total: 0, page: 1, totalPages: 1 });

  const [q, setQ] = useState('');
  const [location, setLocation] = useState('');
  const [category, setCategory] = useState('');
  const [workplaceType, setWorkplaceType] = useState('');
  const [employmentType, setEmploymentType] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    api.get('/jobs/categories')
      .then((res) => {
        if (res.success && Array.isArray(res.data)) setCategories(res.data);
      })
      .catch(() => {});
  }, []);

  const fetchJobs = useCallback(async () => {
    setLoading(true);
    try {
      const queryParams = new URLSearchParams();
      if (q.trim()) queryParams.set('q', q.trim());
      if (location.trim()) queryParams.set('location', location.trim());
      if (category) queryParams.set('category', category);
      if (workplaceType) queryParams.set('workplaceType', workplaceType);
      if (employmentType) queryParams.set('employmentType', employmentType);
      queryParams.set('page', page.toString());
      queryParams.set('limit', '9');

      const res = await api.get(`/jobs/search?${queryParams.toString()}`);
      if (res.success) {
        setJobs(res.data || []);
        setPagination(res.pagination || { total: 0, page: 1, totalPages: 1 });
      }
    } catch (err) {
      error(err.data?.message || err.message || 'Failed to load available jobs.');
    } finally {
      setLoading(false);
    }
  }, [q, location, category, workplaceType, employmentType, page]);

  useEffect(() => {
    fetchJobs();
  }, [fetchJobs]);

  const handleToggleSave = async (jobId) => {
    try {
      const res = await api.post(`/seeker/jobs/${jobId}/save`);
      if (res.success) {
        success(res.message);
        setJobs((prev) => prev.map((j) => (j.id === jobId ? { ...j, isSaved: res.isSaved } : j)));
      }
    } catch (err) {
      error(err.data?.message || 'Failed to update bookmark.');
    }
  };

  const resetFilters = () => {
    setQ('');
    setLocation('');
    setCategory('');
    setWorkplaceType('');
    setEmploymentType('');
    setPage(1);
  };

  return (
    <DashboardLayout title="Posted Job Openings" navItems={seekerNavItems}>
      {/* Search & Filter Card */}
      <div className="card p-4 border-0 shadow-sm mb-4">
        <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
          <div>
            <h5 className="fw-bold mb-1">Explore Available Job Vacancies</h5>
            <p className="text-muted small mb-0">
              Showing {pagination.total} verified opportunities exclusively visible in your Seeker account.
            </p>
          </div>
          <button type="button" className="btn btn-outline-secondary btn-sm" onClick={resetFilters}>
            Reset Filters
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            fetchJobs();
          }}
          className="row g-2"
        >
          <div className="col-md-3">
            <input
              type="text"
              className="form-control form-control-sm"
              placeholder="Keyword, role, skills..."
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <div className="col-md-2">
            <input
              type="text"
              className="form-control form-control-sm"
              placeholder="City / Location"
              value={location}
              onChange={(e) => {
                setLocation(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <div className="col-md-3">
            <select
              className="form-select form-select-sm"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.slug || c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="col-md-2">
            <select
              className="form-select form-select-sm"
              value={workplaceType}
              onChange={(e) => {
                setWorkplaceType(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Any Mode</option>
              <option value="ONSITE">Onsite</option>
              <option value="HYBRID">Hybrid</option>
              <option value="REMOTE">Remote</option>
            </select>
          </div>
          <div className="col-md-2">
            <select
              className="form-select form-select-sm"
              value={employmentType}
              onChange={(e) => {
                setEmploymentType(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Types</option>
              <option value="FULL_TIME">Full Time</option>
              <option value="PART_TIME">Part Time</option>
              <option value="CONTRACT">Contract</option>
              <option value="INTERNSHIP">Internship</option>
            </select>
          </div>
        </form>
      </div>

      {/* Results */}
      {loading ? (
        <div className="card p-5 border-0 shadow-sm text-center">
          <div className="spinner-border text-primary mx-auto" role="status"></div>
        </div>
      ) : jobs.length === 0 ? (
        <div className="card p-5 border-0 shadow-sm text-center text-muted">
          <i className="bi bi-briefcase fs-1 mb-2 d-block"></i>
          <h6>No matching posted jobs found</h6>
          <p className="small mb-3">Try adjusting your search keywords or resetting filters.</p>
          <button type="button" className="btn btn-navy btn-sm mx-auto" onClick={resetFilters}>
            Show All Posted Jobs
          </button>
        </div>
      ) : (
        <div className="row g-3">
          {jobs.map((job) => (
            <div key={job.id} className="col-12">
              <div className="card p-4 border-0 shadow-sm">
                <div className="d-flex flex-column flex-md-row justify-content-between gap-3">
                  <div>
                    <div className="d-flex align-items-center gap-2 mb-1">
                      <span className="fw-semibold text-muted small">{job.companyName}</span>
                      {job.employer?.verificationStatus === 'APPROVED' && (
                        <i className="bi bi-patch-check-fill text-primary" title="Verified Employer"></i>
                      )}
                      {job.isFeatured && <span className="badge bg-warning text-dark">Featured</span>}
                    </div>
                    <h5 className="fw-bold mb-2">{job.title}</h5>

                    <div className="d-flex flex-wrap gap-2 mb-2">
                      <span className="badge badge-soft-secondary">
                        <i className="bi bi-geo-alt me-1"></i>{job.location}
                      </span>
                      {job.category?.name && (
                        <span className="badge badge-soft-primary">
                          <i className="bi bi-briefcase me-1"></i>{job.category.name}
                        </span>
                      )}
                      <span className="badge badge-soft-info">
                        <i className="bi bi-clock me-1"></i>{(job.employmentType || 'FULL_TIME').replace(/_/g, ' ')}
                      </span>
                      <span className="badge badge-soft-success">
                        <i className="bi bi-laptop me-1"></i>{job.workplaceType || 'ONSITE'}
                      </span>
                    </div>

                    {job.skills && job.skills.length > 0 && (
                      <div className="d-flex flex-wrap gap-1 mt-2">
                        {job.skills.slice(0, 5).map((sk, idx) => (
                          <span key={sk.id || idx} className="badge bg-light text-muted border">
                            {sk.name || sk}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="text-md-end d-flex flex-md-column justify-content-between align-items-end flex-shrink-0">
                    <div>
                      <div className="fw-bold text-success fs-5">
                        {job.minSalary && job.maxSalary
                          ? `₹${(job.minSalary / 100000).toFixed(1)}L - ₹${(job.maxSalary / 100000).toFixed(1)}L`
                          : job.minSalary
                            ? `₹${(job.minSalary / 100000).toFixed(1)}L+`
                            : 'Competitive'}
                      </div>
                      <small className="text-muted">per annum</small>
                    </div>

                    <div className="d-flex align-items-center gap-2 mt-md-3">
                      <button
                        type="button"
                        className={`btn btn-sm ${job.isSaved ? 'btn-danger' : 'btn-outline-secondary'} rounded-circle`}
                        style={{ width: '36px', height: '36px' }}
                        onClick={() => handleToggleSave(job.id)}
                        title={job.isSaved ? 'Saved' : 'Save Job'}
                      >
                        <i className={`bi ${job.isSaved ? 'bi-bookmark-fill' : 'bi-bookmark'}`}></i>
                      </button>
                      <Link to={`/jobs/${job.id}`} className="btn btn-navy btn-sm px-3">
                        View Details & Apply <i className="bi bi-arrow-right ms-1"></i>
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {pagination.totalPages > 1 && (
        <div className="d-flex justify-content-center mt-4">
          <nav>
            <ul className="pagination pagination-sm">
              <li className={`page-item ${pagination.page <= 1 ? 'disabled' : ''}`}>
                <button className="page-link" onClick={() => setPage((p) => Math.max(1, p - 1))}>
                  Previous
                </button>
              </li>
              {Array.from({ length: pagination.totalPages }).map((_, i) => (
                <li key={i} className={`page-item ${pagination.page === i + 1 ? 'active' : ''}`}>
                  <button className="page-link" onClick={() => setPage(i + 1)}>
                    {i + 1}
                  </button>
                </li>
              ))}
              <li className={`page-item ${pagination.page >= pagination.totalPages ? 'disabled' : ''}`}>
                <button
                  className="page-link"
                  onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                >
                  Next
                </button>
              </li>
            </ul>
          </nav>
        </div>
      )}
    </DashboardLayout>
  );
};

export default SeekerJobs;
