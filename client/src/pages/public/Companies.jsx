import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../../components/common/Navbar';
import Footer from '../../components/common/Footer';
import api from '../../services/api';
import { DEFAULT_COMPANIES } from '../../data/defaultShowcaseData';

const Companies = () => {
  const [companies, setCompanies] = useState(DEFAULT_COMPANIES);
  const [q, setQ] = useState('');

  useEffect(() => {
    api.get('/jobs/homepage')
      .then((res) => {
        if (res.success && res.featuredCompanies?.length > 0) {
          setCompanies(res.featuredCompanies);
        }
      })
      .catch(() => {});
  }, []);

  const filtered = companies.filter((c) =>
    c.companyName.toLowerCase().includes(q.toLowerCase()) ||
    (c.industry && c.industry.toLowerCase().includes(q.toLowerCase())) ||
    (c.city && c.city.toLowerCase().includes(q.toLowerCase()))
  );

  return (
    <div className="d-flex flex-column min-vh-100">
      <Navbar />

      <section className="bg-navy text-white py-5">
        <div className="container text-center" style={{ maxWidth: '720px' }}>
          <h2 className="fw-bold mb-2">Explore Verified Employers</h2>
          <p className="opacity-75 mb-4">
            Discover premier companies hiring across technology, healthcare, logistics, and finance.
          </p>
          <div className="input-group mx-auto shadow-sm" style={{ maxWidth: '520px' }}>
            <span className="input-group-text bg-white border-0 text-muted">
              <i className="bi bi-search"></i>
            </span>
            <input
              type="text"
              className="form-control border-0 shadow-none ps-0"
              placeholder="Search companies by name, industry, or city..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
        </div>
      </section>

      <div className="container py-5 flex-grow-1">
        {filtered.length === 0 ? (
          <div className="text-center py-5 text-muted">
            <i className="bi bi-building-exclamation fs-1 mb-2"></i>
            <h5>No companies found matching "{q}"</h5>
          </div>
        ) : (
          <div className="row g-4">
            {filtered.map((comp) => (
              <div key={comp.id} className="col-lg-4 col-md-6">
                <div className="card card-hover p-4 h-100 d-flex flex-column text-center">
                  <div
                    className="mx-auto mb-3 brand-mark"
                    style={{
                      width: '64px',
                      height: '64px',
                      borderRadius: '18px',
                      fontSize: '1.75rem',
                    }}
                  >
                    {comp.companyName.charAt(0)}
                  </div>
                  <h5 className="fw-bold mb-1 d-flex align-items-center justify-content-center gap-1">
                    {comp.companyName}
                    {comp.verificationStatus === 'APPROVED' && (
                      <i className="bi bi-patch-check-fill text-primary" title="Verified Employer"></i>
                    )}
                  </h5>
                  <small className="text-muted mb-2">{comp.industry || 'Technology'}</small>
                  <div className="text-muted small mb-3">
                    <i className="bi bi-geo-alt me-1"></i>{comp.city || 'India'}
                  </div>

                  <div className="mt-auto pt-3 border-top d-flex justify-content-between align-items-center">
                    <span className="badge badge-soft-primary px-3 py-1">
                      {comp._count?.jobs || 0} Open Roles
                    </span>
                    <Link
                      to={`/jobs?q=${encodeURIComponent(comp.companyName)}`}
                      className="btn btn-sm btn-outline-navy"
                    >
                      View Vacancies
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Footer />
    </div>
  );
};

export default Companies;
