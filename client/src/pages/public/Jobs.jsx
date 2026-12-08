import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import Navbar from '../../components/common/Navbar';
import Footer from '../../components/common/Footer';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { DEFAULT_CATEGORIES } from '../../data/defaultShowcaseData';

const Jobs = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { isAuthenticated, isSeeker, loading: authLoading } = useAuth();
  const { success, error } = useToast();

  const [jobs, setJobs] = useState([]);
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);
  const [loading, setLoading] = useState(false);
  const [pagination, setPagination] = useState({ total: 0, page: 1, totalPages: 1 });

  // Filter States
  const [q, setQ] = useState(searchParams.get('q') || '');
  const [location, setLocation] = useState(searchParams.get('location') || '');
  const [category, setCategory] = useState(searchParams.get('category') || '');
  const [workplaceType, setWorkplaceType] = useState(searchParams.get('workplaceType') || '');
  const [employmentType, setEmploymentType] = useState(searchParams.get('employmentType') || '');
  const [salaryMin, setSalaryMin] = useState(searchParams.get('salaryMin') || '');
  const [sortBy, setSortBy] = useState(searchParams.get('sortBy') || 'latest');
  const [featuredOnly, setFeaturedOnly] = useState(searchParams.get('featured') === 'true');
  const [page, setPage] = useState(parseInt(searchParams.get('page') || '1', 10));

  // Fetch Categories on mount
  useEffect(() => {
    api.get('/jobs/categories')
      .then((res) => {
        if (res.success && res.data?.length > 0) setCategories(res.data);
      })
      .catch(() => {});
  }, []);

  const fetchJobs = useCallback(async () => {
    if (authLoading || !isAuthenticated) {
      setJobs([]);
      setPagination({ total: 0, page: 1, totalPages: 1 });
      return;
    }
    setLoading(true);
    try {
      const queryParams = new URLSearchParams();
      if (q) queryParams.set('q', q);
      if (location) queryParams.set('location', location);
      if (category) queryParams.set('category', category);
      if (workplaceType) queryParams.set('workplaceType', workplaceType);
      if (employmentType) queryParams.set('employmentType', employmentType);
      if (salaryMin) queryParams.set('salaryMin', salaryMin);
      if (sortBy) queryParams.set('sortBy', sortBy);
      if (featuredOnly) queryParams.set('featured', 'true');
      queryParams.set('page', page.toString());
      queryParams.set('limit', '9');

      const res = await api.get(`/jobs/search?${queryParams.toString()}`);
      if (res.success) {
        setJobs(res.data || []);
        setPagination(res.pagination || { total: 0, page: 1, totalPages: 1 });
      }
    } catch (err) {
      setJobs([]);
      setPagination({ total: 0, page: 1, totalPages: 1 });
    } finally {
      setLoading(false);
    }
  }, [authLoading, isAuthenticated, q, location, category, workplaceType, employmentType, salaryMin, sortBy, featuredOnly, page]);

  useEffect(() => {
    fetchJobs();
  }, [fetchJobs]);

  const handleFilterSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    fetchJobs();
  };

  const handleClearFilters = () => {
    setQ('');
    setLocation('');
    setCategory('');
    setWorkplaceType('');
    setEmploymentType('');
    setSalaryMin('');
    setSortBy('latest');
    setFeaturedOnly(false);
    setPage(1);
    setSearchParams({});
  };

  const applyQuickChip = (chip) => {
    setPage(1);
    if (chip === 'ALL') {
      handleClearFilters();
      return;
    }
    if (chip === 'REMOTE') {
      setWorkplaceType((prev) => (prev === 'REMOTE' ? '' : 'REMOTE'));
    } else if (chip === 'HYBRID') {
      setWorkplaceType((prev) => (prev === 'HYBRID' ? '' : 'HYBRID'));
    } else if (chip === 'INTERNSHIP') {
      setEmploymentType((prev) => (prev === 'INTERNSHIP' ? '' : 'INTERNSHIP'));
    } else if (chip === 'FEATURED') {
      setFeaturedOnly((prev) => !prev);
    } else if (['Pune', 'Bengaluru', 'Mumbai'].includes(chip)) {
      setLocation((prev) => (prev === chip ? '' : chip));
    }
  };

  const handleToggleSave = async (jobId, e) => {
    e.preventDefault();
    e.stopPropagation();

    if (!isSeeker) {
      error('Please sign in as a job seeker to bookmark jobs.');
      return;
    }

    try {
      const res = await api.post(`/seeker/jobs/${jobId}/save`);
      if (res.success) {
        success(res.message);
        setJobs((prev) =>
          prev.map((j) => (j.id === jobId ? { ...j, isSaved: res.isSaved } : j))
        );
      }
    } catch (err) {
      error(err.data?.message || 'Failed to update bookmark.');
    }
  };

  return (
    <div className="d-flex flex-column min-vh-100">
      <Navbar />

      {/* Header Search Banner */}
      <section className="bg-navy text-white py-4 border-bottom">
        <div className="container">
          <div className="row align-items-center">
            <div className="col-lg-6">
              <h2 className="fw-bold mb-1">Find Verified Job Openings</h2>
              <p className="opacity-75 mb-0 small">
                {isAuthenticated
                  ? `Showing ${pagination.total} opportunities from top pre-screened companies.`
                  : 'Sign in as a Seeker to unlock and apply to posted job vacancies.'}
              </p>
            </div>
            {isAuthenticated && (
              <div className="col-lg-6 mt-3 mt-lg-0">
                <form onSubmit={handleFilterSubmit} className="d-flex gap-2">
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Keywords, skills, or job title..."
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                  />
                  <button type="submit" className="btn btn-accent px-4 flex-shrink-0">
                    <i className="bi bi-search me-1"></i>Search
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      </section>

      {!authLoading && !isAuthenticated ? (
        <div className="container py-5 flex-grow-1 d-flex align-items-center justify-content-center">
          <div className="card p-5 border-0 shadow-sm text-center" style={{ maxWidth: '540px', borderRadius: '20px' }}>
            <div
              className="mx-auto mb-3 d-flex align-items-center justify-content-center rounded-circle"
              style={{ width: '64px', height: '64px', backgroundColor: 'var(--accent-light)', color: 'var(--accent-blue)' }}
            >
              <i className="bi bi-person-lock fs-2"></i>
            </div>
            <h4 className="fw-bold mb-2">Seeker Login Required</h4>
            <p className="text-muted small mb-4">
              Posted job openings are not shown on public pages. Please sign in with your Seeker account to view all posted jobs directly inside your Seeker profile.
            </p>
            <div className="d-flex flex-wrap justify-content-center gap-2">
              <Link to="/login?redirect=/seeker/jobs" className="btn btn-navy px-4">
                <i className="bi bi-box-arrow-in-right me-1"></i>Sign In as Seeker
              </Link>
              <Link to="/register" className="btn btn-outline-navy px-4">
                Register as Seeker
              </Link>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Main Content: Sidebar Filters & Results */}
      <div className="container py-4 flex-grow-1">
        <div className="row g-4">
          {/* Filters Sidebar */}
          <div className="col-lg-3">
            <div className="card p-4 border-0 shadow-sm sticky-top" style={{ top: '90px' }}>
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h6 className="fw-bold mb-0">Filters</h6>
                <button
                  type="button"
                  className="btn btn-sm btn-link text-decoration-none p-0 text-muted"
                  onClick={handleClearFilters}
                  style={{ fontSize: '0.8rem' }}
                >
                  Reset All
                </button>
              </div>

              <form onSubmit={handleFilterSubmit}>
                {/* Category Filter */}
                <div className="mb-3">
                  <label className="form-label small fw-semibold">Industry Category</label>
                  <select
                    className="form-select form-select-sm"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                  >
                    <option value="">All Categories</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.slug}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Location Filter */}
                <div className="mb-3">
                  <label className="form-label small fw-semibold">Location / City</label>
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    placeholder="e.g. Bengaluru, Mumbai"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                  />
                </div>

                {/* Workplace Type */}
                <div className="mb-3">
                  <label className="form-label small fw-semibold">Workplace Mode</label>
                  <select
                    className="form-select form-select-sm"
                    value={workplaceType}
                    onChange={(e) => setWorkplaceType(e.target.value)}
                  >
                    <option value="">Any Mode</option>
                    <option value="REMOTE">Remote</option>
                    <option value="HYBRID">Hybrid</option>
                    <option value="ONSITE">Onsite</option>
                  </select>
                </div>

                {/* Employment Type */}
                <div className="mb-3">
                  <label className="form-label small fw-semibold">Job Type</label>
                  <select
                    className="form-select form-select-sm"
                    value={employmentType}
                    onChange={(e) => setEmploymentType(e.target.value)}
                  >
                    <option value="">All Types</option>
                    <option value="FULL_TIME">Full Time</option>
                    <option value="PART_TIME">Part Time</option>
                    <option value="CONTRACT">Contract</option>
                    <option value="INTERNSHIP">Internship</option>
                  </select>
                </div>

                {/* Minimum Salary Filter */}
                <div className="mb-3">
                  <label className="form-label small fw-semibold">Minimum Salary</label>
                  <select
                    className="form-select form-select-sm"
                    value={salaryMin}
                    onChange={(e) => {
                      setSalaryMin(e.target.value);
                      setPage(1);
                    }}
                  >
                    <option value="">Any Salary</option>
                    <option value="500000">₹5.0L+ / yr</option>
                    <option value="1000000">₹10.0L+ / yr</option>
                    <option value="1500000">₹15.0L+ / yr</option>
                  </select>
                </div>

                {/* Featured Only */}
                <div className="form-check mb-4">
                  <input
                    className="form-check-input"
                    type="checkbox"
                    id="featuredCheckbox"
                    checked={featuredOnly}
                    onChange={(e) => setFeaturedOnly(e.target.checked)}
                  />
                  <label className="form-check-label small" htmlFor="featuredCheckbox">
                    Featured Openings Only
                  </label>
                </div>

                <button type="submit" className="btn btn-navy btn-sm w-100 py-2">
                  Apply Filters
                </button>
              </form>
            </div>
          </div>

          {/* Job Listings Grid */}
          <div className="col-lg-9">
            {/* Quick Filter Chips */}
            <div className="d-flex flex-wrap gap-2 mb-3">
              {[
                { key: 'ALL', label: 'All Openings', active: !q && !location && !category && !workplaceType && !employmentType && !salaryMin && !featuredOnly },
                { key: 'REMOTE', label: 'Remote', icon: 'bi-wifi', active: workplaceType === 'REMOTE' },
                { key: 'HYBRID', label: 'Hybrid', icon: 'bi-building', active: workplaceType === 'HYBRID' },
                { key: 'INTERNSHIP', label: 'Internship', icon: 'bi-mortarboard', active: employmentType === 'INTERNSHIP' },
                { key: 'FEATURED', label: 'Featured', icon: 'bi-star-fill', active: featuredOnly },
                { key: 'Pune', label: 'Pune', icon: 'bi-geo-alt', active: location === 'Pune' },
                { key: 'Bengaluru', label: 'Bengaluru', icon: 'bi-geo-alt', active: location === 'Bengaluru' },
                { key: 'Mumbai', label: 'Mumbai', icon: 'bi-geo-alt', active: location === 'Mumbai' },
              ].map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  onClick={() => applyQuickChip(chip.key)}
                  className={`btn btn-sm rounded-pill px-3 ${
                    chip.active ? 'btn-navy shadow-sm' : 'btn-outline-navy'
                  }`}
                >
                  {chip.icon && <i className={`bi ${chip.icon} me-1`}></i>}
                  {chip.label}
                </button>
              ))}
            </div>

            {/* Sorting and Summary Bar */}
            <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-2">
              <div className="text-muted small">
                Showing <strong>{jobs.length}</strong> of <strong>{pagination.total}</strong> results
              </div>

              <div className="d-flex align-items-center gap-2">
                <label className="small text-muted mb-0">Sort By:</label>
                <select
                  className="form-select form-select-sm shadow-none"
                  style={{ width: '160px' }}
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                >
                  <option value="latest">Newest First</option>
                  <option value="salary_high">Salary: High to Low</option>
                  <option value="salary_low">Salary: Low to High</option>
                  <option value="oldest">Oldest First</option>
                </select>
              </div>
            </div>

            {loading ? (
              <div className="d-flex flex-column gap-3">
                {[1, 2, 3].map((idx) => (
                  <div key={idx} className="card p-4 border-0 shadow-sm">
                    <div className="d-flex gap-3">
                      <div className="skeleton" style={{ width: '52px', height: '52px', borderRadius: '14px' }}></div>
                      <div className="flex-grow-1">
                        <div className="skeleton mb-2" style={{ width: '35%', height: '14px' }}></div>
                        <div className="skeleton mb-3" style={{ width: '65%', height: '20px' }}></div>
                        <div className="skeleton" style={{ width: '48%', height: '14px' }}></div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : jobs.length === 0 ? (
              <div className="card p-5 text-center border-0 shadow-sm">
                <i className="bi bi-search text-muted fs-1 mb-3"></i>
                <h5 className="fw-bold">No matching jobs found</h5>
                <p className="text-muted small mb-3">
                  Try adjusting your keywords, selecting a broader category, or clearing filters.
                </p>
                <div>
                  <button className="btn btn-outline-navy btn-sm" onClick={handleClearFilters}>
                    Clear All Filters
                  </button>
                </div>
              </div>
            ) : (
              <div className="row g-3">
                {jobs.map((job) => (
                  <div key={job.id} className="col-12">
                    <Link
                      to={`/jobs/${job.id}`}
                      className="card card-hover p-4 text-decoration-none d-block text-main"
                    >
                      <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-start gap-3">
                        <div className="d-flex gap-3">
                          <div
                            className="brand-mark"
                            style={{
                              width: '52px',
                              height: '52px',
                              borderRadius: '14px',
                              fontSize: '1.25rem',
                            }}
                          >
                            {job.companyName ? job.companyName.charAt(0) : 'J'}
                          </div>

                          <div>
                            <div className="d-flex align-items-center gap-2 mb-1">
                              <span className="fw-semibold text-muted small">{job.companyName}</span>
                              {job.employer?.verificationStatus === 'APPROVED' && (
                                <i className="bi bi-patch-check-fill text-primary" title="Verified Employer"></i>
                              )}
                              {job.isFeatured && (
                                <span className="badge bg-warning text-dark" style={{ fontSize: '0.65rem' }}>
                                  Featured
                                </span>
                              )}
                            </div>

                            <h5 className="fw-bold mb-2 text-main">{job.title}</h5>

                            <div className="d-flex flex-wrap gap-2 mb-2">
                              <span className="badge badge-soft-secondary">
                                <i className="bi bi-geo-alt me-1"></i>{job.location}
                              </span>
                              <span className="badge badge-soft-primary">
                                <i className="bi bi-briefcase me-1"></i>{job.category?.name || 'General'}
                              </span>
                              <span className="badge badge-soft-info">
                                <i className="bi bi-clock me-1"></i>{job.employmentType.replace('_', ' ')}
                              </span>
                              <span className="badge badge-soft-success">
                                <i className="bi bi-laptop me-1"></i>{job.workplaceType}
                              </span>
                              <span className="badge badge-soft-warning">
                                <i className="bi bi-award me-1"></i>
                                {job.experienceMin === 0 && !job.experienceMax
                                  ? 'Fresher'
                                  : `${job.experienceMin}${job.experienceMax ? `-${job.experienceMax}` : '+'} yrs`}
                              </span>
                              {job.openings > 1 && (
                                <span className="badge badge-soft-secondary">
                                  <i className="bi bi-people me-1"></i>{job.openings} openings
                                </span>
                              )}
                            </div>

                            {/* Skills Chips */}
                            {job.skills && job.skills.length > 0 && (
                              <div className="d-flex flex-wrap gap-1 mt-2">
                                {job.skills.slice(0, 5).map((sk) => (
                                  <span
                                    key={sk.id}
                                    className="badge bg-light text-muted border"
                                    style={{ fontSize: '0.75rem' }}
                                  >
                                    {sk.name}
                                  </span>
                                ))}
                                {job.skills.length > 5 && (
                                  <span className="badge bg-light text-muted border" style={{ fontSize: '0.75rem' }}>
                                    +{job.skills.length - 5} more
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Right: Salary & Bookmark */}
                        <div className="text-md-end d-flex flex-md-column justify-content-between align-items-end flex-shrink-0">
                          <div>
                            <div className="fw-bold text-success fs-5">
                              {job.minSalary && job.maxSalary
                                ? `₹${(job.minSalary / 100000).toFixed(1)}L - ₹${(job.maxSalary / 100000).toFixed(1)}L`
                                : job.minSalary
                                  ? `₹${(job.minSalary / 100000).toFixed(1)}L+`
                                  : 'Competitive'}
                            </div>
                            <small className="text-muted d-block">per annum</small>
                          </div>

                          <div className="mt-md-3 d-flex align-items-center gap-2">
                            {isSeeker && (
                              <button
                                className={`btn btn-sm ${job.isSaved ? 'btn-danger' : 'btn-outline-secondary'} rounded-circle`}
                                style={{ width: '36px', height: '36px' }}
                                onClick={(e) => handleToggleSave(job.id, e)}
                                title={job.isSaved ? 'Saved to Bookmarks' : 'Save Job'}
                              >
                                <i className={`bi ${job.isSaved ? 'bi-bookmark-fill' : 'bi-bookmark'}`}></i>
                              </button>
                            )}
                            <span className="btn btn-navy btn-sm px-3">
                              View Details <i className="bi bi-chevron-right ms-1"></i>
                            </span>
                          </div>
                        </div>
                      </div>
                    </Link>
                  </div>
                ))}
              </div>
            )}

            {/* Pagination Controls */}
            {pagination.totalPages > 1 && (
              <div className="d-flex justify-content-center mt-4">
                <nav>
                  <ul className="pagination">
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
          </div>
        </div>
      </div>
        </>
      )}

      <Footer />
    </div>
  );
};

export default Jobs;
