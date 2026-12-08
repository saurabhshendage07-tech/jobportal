import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Navbar from '../../components/common/Navbar';
import Footer from '../../components/common/Footer';
import PromoVideoPlayer from '../../components/common/PromoVideoPlayer';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_COMPANIES,
  DEFAULT_SLIDES,
  DEFAULT_STATS,
} from '../../data/defaultShowcaseData';

const TRENDING_TAGS = ['React.js', 'Node.js', 'Python AI', 'UI/UX Design', 'Remote', 'Internship'];

const Home = () => {
  const navigate = useNavigate();
  const { isAuthenticated, isSeeker } = useAuth();

  // Search Form State
  const [keyword, setKeyword] = useState('');
  const [location, setLocation] = useState('');
  const [category, setCategory] = useState('');

  // CMS & Dynamic Data (posted jobs are shown inside Seeker Profile/Dashboard after login)
  const [homepageData, setHomepageData] = useState({
    slides: DEFAULT_SLIDES,
    promoVideo: null,
    featuredCompanies: DEFAULT_COMPANIES,
  });
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);
  const [stats, setStats] = useState(DEFAULT_STATS);

  // Active Carousel Slide Index (0, 1, 2)
  const [currentSlide, setCurrentSlide] = useState(0);
  const [howItWorksTab, setHowItWorksTab] = useState('seeker');

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [homeRes, catRes, statRes] = await Promise.all([
          api.get('/jobs/homepage'),
          api.get('/jobs/categories'),
          api.get('/jobs/stats'),
        ]);

        if (homeRes.success) {
          setHomepageData({
            slides: homeRes.slides?.length > 0 ? homeRes.slides : DEFAULT_SLIDES,
            promoVideo: homeRes.promoVideo,
            featuredCompanies:
              homeRes.featuredCompanies?.length > 0
                ? homeRes.featuredCompanies
                : DEFAULT_COMPANIES,
          });
        }

        if (catRes.success && catRes.data?.length > 0) setCategories(catRes.data);
        if (statRes.success && statRes.stats) setStats(statRes.stats);
      } catch (err) {
        // Keep curated showcase defaults when backend is unavailable
      }
    };

    fetchData();
  }, []);

  // Auto slide carousel every 6 seconds if slides exist
  useEffect(() => {
    if (!homepageData.slides || homepageData.slides.length === 0) return;
    const interval = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % homepageData.slides.length);
    }, 6000);
    return () => clearInterval(interval);
  }, [homepageData.slides]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (keyword.trim()) params.append('q', keyword.trim());
    if (location.trim()) params.append('location', location.trim());
    if (category) params.append('category', category);
    navigate(`/jobs?${params.toString()}`);
  };

  const nextSlide = () => {
    if (homepageData.slides.length === 0) return;
    setCurrentSlide((prev) => (prev + 1) % homepageData.slides.length);
  };

  const prevSlide = () => {
    if (homepageData.slides.length === 0) return;
    setCurrentSlide((prev) => (prev - 1 + homepageData.slides.length) % homepageData.slides.length);
  };

  return (
    <div className="d-flex flex-column min-vh-100">
      <Navbar />

      {/* Hero Section */}
      <section className="hero-gradient py-5 py-lg-6 position-relative">
        <div className="container py-4">
          <div className="row align-items-center g-5">
            <div className="col-lg-7 text-center text-lg-start">
              <span className="badge badge-soft-info px-3 py-2 rounded-pill mb-3 fw-bold">
                <i className="bi bi-patch-check-fill me-1 text-info"></i>Verified Recruitment Platform
              </span>
              <h1 className="display-4 fw-extrabold mb-3 text-white" style={{ letterSpacing: '-1px' }}>
                Find Your Dream Job. <br />
                <span style={{ color: '#38bdf8' }}>Build Your Future.</span>
              </h1>
              <p className="lead opacity-90 mb-4" style={{ fontSize: '1.15rem', maxWidth: '620px' }}>
                Connect with leading verified employers, discover opportunities matched to your skill profile, and streamline your workforce with smart screening and automated attendance management.
              </p>

              {/* Search Bar Container */}
              <div className="hero-search-box text-dark mb-4">
                <form onSubmit={handleSearchSubmit}>
                  <div className="row g-2 align-items-center">
                    <div className="col-md-4">
                      <div className="input-group">
                        <span className="input-group-text bg-transparent border-0 text-muted">
                          <i className="bi bi-search"></i>
                        </span>
                        <input
                          type="text"
                          className="form-control border-0 shadow-none ps-0"
                          placeholder="Job title, skills..."
                          value={keyword}
                          onChange={(e) => setKeyword(e.target.value)}
                        />
                      </div>
                    </div>
                    <div className="col-md-3 border-start-md">
                      <div className="input-group">
                        <span className="input-group-text bg-transparent border-0 text-muted">
                          <i className="bi bi-geo-alt"></i>
                        </span>
                        <input
                          type="text"
                          className="form-control border-0 shadow-none ps-0"
                          placeholder="City / Remote"
                          value={location}
                          onChange={(e) => setLocation(e.target.value)}
                        />
                      </div>
                    </div>
                    <div className="col-md-3 border-start-md">
                      <select
                        className="form-select border-0 shadow-none text-muted"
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
                    <div className="col-md-2">
                      <button type="submit" className="btn btn-navy w-100 py-2">
                        Find Jobs
                      </button>
                    </div>
                  </div>
                </form>
              </div>

              {/* Action Buttons */}
              <div className="d-flex flex-wrap gap-3 justify-content-center justify-content-lg-start mb-4">
                <Link to="/jobs" className="btn btn-accent px-4 py-2">
                  <i className="bi bi-briefcase me-2"></i>Browse Active Jobs
                </Link>
                <Link to="/employer/post-job" className="btn btn-outline-light px-4 py-2">
                  <i className="bi bi-building me-2"></i>Post a Vacancy
                </Link>
              </div>

              {/* Trending Searches */}
              <div className="d-flex flex-wrap align-items-center gap-2 justify-content-center justify-content-lg-start">
                <span className="small opacity-75">Trending:</span>
                {TRENDING_TAGS.map((tag) => (
                  <Link
                    key={tag}
                    to={
                      tag === 'Remote'
                        ? '/jobs?workplaceType=REMOTE'
                        : tag === 'Internship'
                          ? '/jobs?employmentType=INTERNSHIP'
                          : `/jobs?q=${encodeURIComponent(tag)}`
                    }
                    className="badge rounded-pill bg-white bg-opacity-10 text-white border border-white border-opacity-25 px-3 py-2 text-decoration-none fw-normal"
                  >
                    {tag}
                  </Link>
                ))}
              </div>
            </div>

            {/* Hero Side Graphic / Quick Stats Card */}
            <div className="col-lg-5">
              <div className="card border-0 shadow-lg p-4 bg-white text-dark" style={{ borderRadius: '20px' }}>
                <div className="d-flex align-items-center justify-content-between pb-3 border-bottom mb-3">
                  <div className="d-flex align-items-center gap-2">
                    <span className="badge rounded-circle bg-success p-2"></span>
                    <span className="fw-bold small text-uppercase text-muted">Live Platform Activity</span>
                  </div>
                  <span className="badge bg-soft-primary text-primary px-2 py-1">2026 Ready</span>
                </div>

                <div className="row g-3 text-center mb-3">
                  <div className="col-6">
                    <div className="p-3 rounded-3 bg-light">
                      <div className="fs-3 fw-bold text-navy">{stats.activeJobs}+</div>
                      <small className="text-muted">Active Opportunities</small>
                    </div>
                  </div>
                  <div className="col-6">
                    <div className="p-3 rounded-3 bg-light">
                      <div className="fs-3 fw-bold text-success">{stats.verifiedCompanies}+</div>
                      <small className="text-muted">Verified Employers</small>
                    </div>
                  </div>
                </div>

                <div className="card bg-navy text-white p-3 border-0 rounded-3">
                  <div className="d-flex align-items-center gap-3">
                    <i className="bi bi-shield-check fs-2 text-info"></i>
                    <div>
                      <h6 className="mb-0 fw-bold">100% Genuine Employers</h6>
                      <small className="opacity-75">Every employer undergoes strict GST & documentation screening.</small>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Exactly Three-Image Moving Promotional Carousel */}
      <section className="py-5 bg-light position-relative">
        <div className="container">
          <div className="d-flex align-items-center justify-content-between mb-4">
            <div>
              <span className="text-primary fw-bold text-uppercase small">Spotlight Highlights</span>
              <h2 className="fw-bold mb-0">Featured Hiring Initiatives</h2>
            </div>
            <div className="d-flex gap-2">
              <button
                className="btn btn-outline-secondary rounded-circle d-flex align-items-center justify-content-center"
                style={{ width: '40px', height: '40px' }}
                onClick={prevSlide}
                aria-label="Previous Slide"
              >
                <i className="bi bi-chevron-left"></i>
              </button>
              <button
                className="btn btn-outline-secondary rounded-circle d-flex align-items-center justify-content-center"
                style={{ width: '40px', height: '40px' }}
                onClick={nextSlide}
                aria-label="Next Slide"
              >
                <i className="bi bi-chevron-right"></i>
              </button>
            </div>
          </div>

          {/* 3-Image Promotional Carousel */}
          <div className="position-relative rounded-4 overflow-hidden shadow-md">
            {(homepageData.slides?.length > 0 ? homepageData.slides : DEFAULT_SLIDES).map((slide, idx) => (
              <div
                key={slide.id || idx}
                className={`position-relative ${idx === currentSlide ? 'd-block' : 'd-none'}`}
                style={{ transition: 'opacity 0.5s ease-in-out' }}
              >
                <img
                  src={slide.imageUrl}
                  alt={slide.title}
                  className="w-100 home-carousel-img"
                />
                <div
                  className="position-absolute bottom-0 start-0 w-100 p-4 p-md-5 text-white"
                  style={{ background: 'linear-gradient(transparent, rgba(15, 42, 74, 0.95))' }}
                >
                  <div style={{ maxWidth: '700px' }}>
                    <span className="badge bg-primary px-3 py-1 mb-2">
                      Spotlight {idx + 1} of {(homepageData.slides?.length > 0 ? homepageData.slides : DEFAULT_SLIDES).length}
                    </span>
                    <h3 className="fw-bold mb-2 text-white">{slide.title}</h3>
                    <p className="opacity-90 mb-3 small d-none d-md-block">{slide.subtitle}</p>
                    <Link to={slide.ctaLink || '/jobs'} className="btn btn-accent btn-sm px-4 py-2">
                      {slide.ctaText || 'Learn More'} <i className="bi bi-arrow-right ms-1"></i>
                    </Link>
                  </div>
                </div>
              </div>
            ))}

            {/* Indicators */}
            <div className="position-absolute bottom-0 end-0 p-4 d-flex gap-2">
              {(homepageData.slides?.length > 0 ? homepageData.slides : DEFAULT_SLIDES).map((_, idx) => (
                <button
                  key={idx}
                  className={`btn p-0 rounded-circle ${idx === currentSlide ? 'bg-white' : 'bg-white bg-opacity-50'}`}
                  style={{ width: '12px', height: '12px' }}
                  onClick={() => setCurrentSlide(idx)}
                  aria-label={`Go to slide ${idx + 1}`}
                ></button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 60-Second Recruitment Promotional Video Section */}
      <section className="py-5" style={{ backgroundColor: 'var(--bg-main)' }}>
        <div className="container">
          <div className="row align-items-center g-5">
            <div className="col-lg-5">
              <span className="badge badge-soft-primary px-3 py-2 rounded-pill mb-3 fw-bold">
                <i className="bi bi-play-circle-fill me-1"></i>Watch Platform Overview
              </span>
              <h2 className="fw-bold mb-3">
                {homepageData.promoVideo?.title || 'Discover the Future of Intelligent Recruitment'}
              </h2>
              <p className="text-muted mb-4" style={{ lineHeight: '1.7' }}>
                {homepageData.promoVideo?.description ||
                  'Watch how NextHire bridges the gap between ambitious professionals and top enterprises through verified identity checks, screening questions, and streamlined workforce attendance.'}
              </p>
              <div className="d-flex flex-column gap-3 mb-4">
                <div className="d-flex align-items-center gap-3">
                  <div className="bg-light p-2 rounded-circle text-primary">
                    <i className="bi bi-lightning-charge-fill fs-5"></i>
                  </div>
                  <div>
                    <h6 className="mb-0 fw-bold">Instant Verified Applications</h6>
                    <small className="text-muted">Apply with saved resumes and verified profile credentials.</small>
                  </div>
                </div>
                <div className="d-flex align-items-center gap-3">
                  <div className="bg-light p-2 rounded-circle text-primary">
                    <i className="bi bi-fingerprint fs-5"></i>
                  </div>
                  <div>
                    <h6 className="mb-0 fw-bold">Biometric & Face Attendance</h6>
                    <small className="text-muted">Enterprise employee management with biometric and PIN fallback.</small>
                  </div>
                </div>
              </div>
              <Link to="/register" className="btn btn-navy px-4 py-2">
                Join NextHire Today
              </Link>
            </div>

            {/* Video Player */}
            <div className="col-lg-7">
              <div className="promo-video-wrapper">
                <PromoVideoPlayer
                  videoUrl={homepageData.promoVideo?.videoUrl}
                  posterUrl={homepageData.promoVideo?.posterUrl}
                  title={homepageData.promoVideo?.title}
                />
              </div>
              <div className="text-center mt-2">
                <small className="text-muted">
                  <i className="bi bi-info-circle me-1"></i>Duration: {homepageData.promoVideo?.durationText || '1:00 min'} • Auto-playing on Home • Replaceable by Administrator
                </small>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Popular Job Categories */}
      <section className="py-5 bg-light">
        <div className="container">
          <div className="text-center mb-5" style={{ maxWidth: '640px', margin: '0 auto' }}>
            <span className="text-primary fw-bold text-uppercase small">Browse Top Fields</span>
            <h2 className="fw-bold">Popular Job Categories</h2>
            <p className="text-muted">Explore high-demand vacancies across specialized industries.</p>
          </div>

          <div className="row g-4">
            {categories.map((cat) => (
              <div key={cat.id} className="col-lg-3 col-md-4 col-sm-6">
                <Link
                  to={`/jobs?category=${cat.slug}`}
                  className="card card-hover p-4 text-decoration-none h-100"
                >
                  <div
                    style={{
                      width: '48px',
                      height: '48px',
                      borderRadius: '12px',
                      backgroundColor: 'var(--accent-light)',
                      color: 'var(--accent-blue)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '1.4rem',
                      marginBottom: '1rem',
                    }}
                  >
                    <i className={`bi ${cat.icon || 'bi-briefcase'}`}></i>
                  </div>
                  <h6 className="fw-bold mb-1 text-main">{cat.name}</h6>
                  <small className="text-muted mb-2">{cat.jobCount || 0} Open Positions</small>
                  <div className="mt-auto pt-2 text-primary small fw-semibold">
                    Explore Roles <i className="bi bi-arrow-right"></i>
                  </div>
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Seeker-Only Job Access Section (Posted Jobs Hidden on Public Landing Page) */}
      <section className="py-5">
        <div className="container">
          <div className="card border-0 shadow-sm p-4 p-md-5 text-center bg-white" style={{ borderRadius: '20px' }}>
            <div
              className="mx-auto mb-3 d-flex align-items-center justify-content-center rounded-circle"
              style={{ width: '64px', height: '64px', backgroundColor: 'var(--accent-light)', color: 'var(--accent-blue)' }}
            >
              <i className="bi bi-shield-lock-fill fs-2"></i>
            </div>
            <span className="text-primary fw-bold text-uppercase small mb-2 d-block">
              Verified Candidate Access
            </span>
            <h2 className="fw-bold mb-2">
              {isSeeker
                ? 'Your Matched Job Openings Are Ready Inside Your Profile'
                : 'Sign In as a Seeker to View Posted Job Openings'}
            </h2>
            <p className="text-muted mx-auto mb-4" style={{ maxWidth: '620px' }}>
              To protect employer listings and deliver verified opportunities matched to your skills, posted job vacancies are displayed exclusively inside your Seeker profile after sign-in.
            </p>
            <div className="d-flex flex-wrap justify-content-center gap-3">
              {isSeeker ? (
                <>
                  <Link to="/seeker/jobs" className="btn btn-navy px-4 py-2 fw-semibold">
                    <i className="bi bi-briefcase me-2"></i>View Posted Jobs in Profile
                  </Link>
                  <Link to="/seeker" className="btn btn-outline-navy px-4 py-2 fw-semibold">
                    <i className="bi bi-person-vcard me-2"></i>Open Seeker Dashboard
                  </Link>
                </>
              ) : isAuthenticated ? (
                <Link to="/jobs" className="btn btn-navy px-4 py-2 fw-semibold">
                  <i className="bi bi-search me-2"></i>Open Job Directory
                </Link>
              ) : (
                <>
                  <Link to="/login?redirect=/seeker/jobs" className="btn btn-navy px-4 py-2 fw-semibold">
                    <i className="bi bi-box-arrow-in-right me-2"></i>Sign In as Seeker
                  </Link>
                  <Link to="/register?role=SEEKER" className="btn btn-outline-navy px-4 py-2 fw-semibold">
                    <i className="bi bi-person-plus me-2"></i>Create Seeker Account
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Featured Companies */}
      <section className="py-5 bg-light">
        <div className="container">
          <div className="text-center mb-5">
            <span className="text-primary fw-bold text-uppercase small">Top Workplaces</span>
            <h2 className="fw-bold">Featured Verified Employers</h2>
            <p className="text-muted">Leading companies actively hiring top talent on NextHire.</p>
          </div>

          <div className="row g-4">
            {homepageData.featuredCompanies.map((comp) => (
              <div key={comp.id} className="col-lg-3 col-md-6">
                <div className="card card-hover p-4 text-center h-100">
                  <div
                    className="mx-auto mb-3 brand-mark"
                    style={{
                      width: '56px',
                      height: '56px',
                      borderRadius: '16px',
                      fontSize: '1.5rem',
                    }}
                  >
                    {comp.companyName.charAt(0)}
                  </div>
                  <h6 className="fw-bold mb-1 d-flex align-items-center justify-content-center gap-1">
                    {comp.companyName}
                    <i className="bi bi-patch-check-fill text-primary" title="Verified Employer"></i>
                  </h6>
                  <p className="text-muted small mb-2">{comp.industry || 'Technology & Innovation'}</p>
                  <span className="badge badge-soft-primary px-3 py-1 mb-3">
                    {comp._count?.jobs || 0} Openings
                  </span>
                  <div>
                    <Link to={`/jobs?q=${encodeURIComponent(comp.companyName)}`} className="btn btn-sm btn-outline-navy w-100">
                      View Open Jobs
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section className="py-5" id="how-it-works">
        <div className="container">
          <div className="text-center mb-5" style={{ maxWidth: '640px', margin: '0 auto' }}>
            <span className="text-primary fw-bold text-uppercase small">Simple & Intuitive</span>
            <h2 className="fw-bold">How NextHire Works</h2>
            <p className="text-muted">Whether you are building your career or growing your workforce.</p>

            <div className="d-inline-flex p-1 bg-light rounded-pill mt-2">
              <button
                className={`btn btn-sm rounded-pill px-4 ${howItWorksTab === 'seeker' ? 'btn-navy' : 'btn-light text-muted'}`}
                onClick={() => setHowItWorksTab('seeker')}
              >
                For Job Seekers
              </button>
              <button
                className={`btn btn-sm rounded-pill px-4 ${howItWorksTab === 'employer' ? 'btn-navy' : 'btn-light text-muted'}`}
                onClick={() => setHowItWorksTab('employer')}
              >
                For Employers
              </button>
            </div>
          </div>

          {howItWorksTab === 'seeker' ? (
            <div className="row g-4 text-center">
              <div className="col-md-3">
                <div className="card p-4 h-100 border-0 shadow-sm">
                  <div className="fs-1 text-primary mb-3"><i className="bi bi-person-badge"></i></div>
                  <h5 className="fw-bold">1. Create Profile</h5>
                  <p className="text-muted small">Register and build your professional profile with skills, experience, and uploaded PDF resume.</p>
                </div>
              </div>
              <div className="col-md-3">
                <div className="card p-4 h-100 border-0 shadow-sm">
                  <div className="fs-1 text-primary mb-3"><i className="bi bi-search"></i></div>
                  <h5 className="fw-bold">2. Discover Verified Jobs</h5>
                  <p className="text-muted small">Filter opportunities by role, location, salary, and remote preference from authentic companies.</p>
                </div>
              </div>
              <div className="col-md-3">
                <div className="card p-4 h-100 border-0 shadow-sm">
                  <div className="fs-1 text-primary mb-3"><i className="bi bi-send-check"></i></div>
                  <h5 className="fw-bold">3. Apply & Screen</h5>
                  <p className="text-muted small">Submit with one click, answer screening questions, and track stages in real-time.</p>
                </div>
              </div>
              <div className="col-md-3">
                <div className="card p-4 h-100 border-0 shadow-sm">
                  <div className="fs-1 text-primary mb-3"><i className="bi bi-trophy"></i></div>
                  <h5 className="fw-bold">4. Interview & Succeed</h5>
                  <p className="text-muted small">Receive interview invitations, calendar invites, and join your new dream team.</p>
                </div>
              </div>
            </div>
          ) : (
            <div className="row g-4 text-center">
              <div className="col-md-3">
                <div className="card p-4 h-100 border-0 shadow-sm">
                  <div className="fs-1 text-primary mb-3"><i className="bi bi-building-check"></i></div>
                  <h5 className="fw-bold">1. Verify Company</h5>
                  <p className="text-muted small">Register your company profile and submit business verification documents for the verified badge.</p>
                </div>
              </div>
              <div className="col-md-3">
                <div className="card p-4 h-100 border-0 shadow-sm">
                  <div className="fs-1 text-primary mb-3"><i className="bi bi-credit-card-2-front"></i></div>
                  <h5 className="fw-bold">2. Select Plan & Post</h5>
                  <p className="text-muted small">Choose Free Trial or Premium plan with Razorpay checkout and publish targeted vacancies.</p>
                </div>
              </div>
              <div className="col-md-3">
                <div className="card p-4 h-100 border-0 shadow-sm">
                  <div className="fs-1 text-primary mb-3"><i className="bi bi-kanban"></i></div>
                  <h5 className="fw-bold">3. Manage ATS Pipeline</h5>
                  <p className="text-muted small">Review resumes, filter by screening scores, record private notes, and schedule interviews.</p>
                </div>
              </div>
              <div className="col-md-3">
                <div className="card p-4 h-100 border-0 shadow-sm">
                  <div className="fs-1 text-primary mb-3"><i className="bi bi-camera-reels"></i></div>
                  <h5 className="fw-bold">4. Track Attendance</h5>
                  <p className="text-muted small">Track employee check-ins using device camera face biometric verification and PIN logs.</p>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Real Platform Statistics */}
      <section className="py-5 bg-navy text-white text-center">
        <div className="container">
          <div className="row g-4">
            <div className="col-md-3 col-6">
              <div className="display-5 fw-extrabold text-info">{stats.activeJobs}+</div>
              <div className="opacity-75 small text-uppercase fw-semibold mt-1">Verified Jobs</div>
            </div>
            <div className="col-md-3 col-6">
              <div className="display-5 fw-extrabold text-info">{stats.verifiedCompanies}+</div>
              <div className="opacity-75 small text-uppercase fw-semibold mt-1">Active Companies</div>
            </div>
            <div className="col-md-3 col-6">
              <div className="display-5 fw-extrabold text-info">{stats.registeredCandidates}+</div>
              <div className="opacity-75 small text-uppercase fw-semibold mt-1">Job Seekers</div>
            </div>
            <div className="col-md-3 col-6">
              <div className="display-5 fw-extrabold text-info">{stats.applicationsProcessed}+</div>
              <div className="opacity-75 small text-uppercase fw-semibold mt-1">Applications Handled</div>
            </div>
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="py-5 bg-light">
        <div className="container">
          <div className="text-center mb-5">
            <span className="text-primary fw-bold text-uppercase small">Real Stories</span>
            <h2 className="fw-bold">Trusted by Candidates & Employers</h2>
            <p className="text-muted small">Sample platform reviews from verified recruitment participants.</p>
          </div>

          <div className="row g-4">
            <div className="col-md-4">
              <div className="card p-4 h-100 border-0 shadow-sm">
                <div className="text-warning mb-3">
                  <i className="bi bi-star-fill"></i>
                  <i className="bi bi-star-fill"></i>
                  <i className="bi bi-star-fill"></i>
                  <i className="bi bi-star-fill"></i>
                  <i className="bi bi-star-fill"></i>
                </div>
                <p className="text-muted mb-4" style={{ fontSize: '0.95rem' }}>
                  "NextHire cut our engineering hiring cycle by over 40%. The screening questions and integrated applicant pipeline make reviewing candidates seamless."
                </p>
                <div className="d-flex align-items-center gap-3 mt-auto">
                  <div className="rounded-circle bg-primary text-white d-flex align-items-center justify-content-center fw-bold" style={{ width: '42px', height: '42px' }}>
                    VS
                  </div>
                  <div>
                    <h6 className="mb-0 fw-bold">Vikramaditya Singhania</h6>
                    <small className="text-muted">Head of Talent, Apex Global Tech</small>
                  </div>
                </div>
              </div>
            </div>

            <div className="col-md-4">
              <div className="card p-4 h-100 border-0 shadow-sm">
                <div className="text-warning mb-3">
                  <i className="bi bi-star-fill"></i>
                  <i className="bi bi-star-fill"></i>
                  <i className="bi bi-star-fill"></i>
                  <i className="bi bi-star-fill"></i>
                  <i className="bi bi-star-fill"></i>
                </div>
                <p className="text-muted mb-4" style={{ fontSize: '0.95rem' }}>
                  "I secured my Senior Full Stack role through NextHire. Real-time application updates and direct interview scheduling eliminated the ghosting I experienced elsewhere."
                </p>
                <div className="d-flex align-items-center gap-3 mt-auto">
                  <div className="rounded-circle bg-success text-white d-flex align-items-center justify-content-center fw-bold" style={{ width: '42px', height: '42px' }}>
                    RS
                  </div>
                  <div>
                    <h6 className="mb-0 fw-bold">Rahul Sharma</h6>
                    <small className="text-muted">Full Stack Engineer</small>
                  </div>
                </div>
              </div>
            </div>

            <div className="col-md-4">
              <div className="card p-4 h-100 border-0 shadow-sm">
                <div className="text-warning mb-3">
                  <i className="bi bi-star-fill"></i>
                  <i className="bi bi-star-fill"></i>
                  <i className="bi bi-star-fill"></i>
                  <i className="bi bi-star-fill"></i>
                  <i className="bi bi-star-fill"></i>
                </div>
                <p className="text-muted mb-4" style={{ fontSize: '0.95rem' }}>
                  "The workforce attendance management with face verification and PIN logs gives our clinical operations an end-to-end recruitment and presence solution."
                </p>
                <div className="d-flex align-items-center gap-3 mt-auto">
                  <div className="rounded-circle bg-info text-white d-flex align-items-center justify-content-center fw-bold" style={{ width: '42px', height: '42px' }}>
                    SR
                  </div>
                  <div>
                    <h6 className="mb-0 fw-bold">Dr. Sunita Rao</h6>
                    <small className="text-muted">Operations Director, Zenith Healthcare</small>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
};

export default Home;
