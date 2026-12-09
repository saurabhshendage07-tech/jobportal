import React, { useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';

const Navbar = () => {
  const { user, isAuthenticated, logout, unreadCount } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [navOpen, setNavOpen] = useState(false);

  const getDashboardPath = () => {
    if (!user) return '/login';
    if (user.role === 'ADMIN') return '/admin';
    if (user.role === 'EMPLOYER') return '/employer';
    return '/seeker';
  };

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <nav className="navbar navbar-expand-lg navbar-custom sticky-top">
      <div className="container">
        {/* Brand Logo */}
        <Link
          className="navbar-brand d-flex align-items-center gap-2"
          to={
            !isAuthenticated && location.pathname === '/login' && !location.search.includes('mode=admin')
              ? '/login?mode=admin'
              : '/'
          }
          onClick={() => setNavOpen(false)}
        >
          <div
            className="brand-mark"
            style={{
              width: '38px',
              height: '38px',
              borderRadius: '10px',
              fontSize: '1.2rem',
            }}
          >
            N
          </div>
          <span className="nav-brand-text">NextHire</span>
        </Link>

        {/* Mobile Toggle Button */}
        <button
          className="navbar-toggler border-0 shadow-none"
          type="button"
          onClick={() => setNavOpen(!navOpen)}
          aria-label="Toggle navigation"
        >
          <i className={`bi ${navOpen ? 'bi-x-lg' : 'bi-list'} fs-2`}></i>
        </button>

        {/* Collapsible Content */}
        <div className={`collapse navbar-collapse ${navOpen ? 'show' : ''}`} id="navbarNav">
          <ul className="navbar-nav mx-auto mb-2 mb-lg-0 gap-lg-1">
            <li className="nav-item">
              <NavLink className="nav-link fw-semibold" to="/" end onClick={() => setNavOpen(false)}>
                Home
              </NavLink>
            </li>
            <li className="nav-item">
              <NavLink className="nav-link fw-semibold" to="/companies" onClick={() => setNavOpen(false)}>
                Companies
              </NavLink>
            </li>
            <li className="nav-item">
              <NavLink className="nav-link fw-semibold" to="/about" onClick={() => setNavOpen(false)}>
                About Us
              </NavLink>
            </li>
            <li className="nav-item">
              <NavLink className="nav-link fw-semibold" to="/contact" onClick={() => setNavOpen(false)}>
                Contact
              </NavLink>
            </li>
          </ul>

          {/* Right Action Buttons */}
          <div className="d-flex align-items-center gap-2 mt-3 mt-lg-0">
            {/* Theme Toggle */}
            <button
              onClick={toggleTheme}
              className="btn btn-sm btn-outline-secondary rounded-circle d-flex align-items-center justify-content-center"
              style={{ width: '36px', height: '36px' }}
              title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              <i className={`bi ${isDark ? 'bi-sun-fill text-warning' : 'bi-moon-stars-fill text-dark'}`}></i>
            </button>

            {isAuthenticated ? (
              <div className="dropdown">
                <button
                  className="btn btn-outline-navy btn-sm dropdown-toggle d-flex align-items-center gap-2"
                  type="button"
                  data-bs-toggle="dropdown"
                  aria-expanded="false"
                >
                  <i className="bi bi-person-circle fs-5"></i>
                  <span>{user.fullName ? user.fullName.split(' ')[0] : 'Account'}</span>
                  {unreadCount > 0 && (
                    <span className="badge rounded-pill bg-danger" style={{ fontSize: '0.65rem' }}>
                      {unreadCount}
                    </span>
                  )}
                </button>
                <ul className="dropdown-menu dropdown-menu-end shadow border-0 mt-2">
                  <li className="px-3 py-2 border-bottom">
                    <div className="fw-bold text-truncate" style={{ maxWidth: '200px' }}>
                      {user.fullName}
                    </div>
                    <small className="text-muted">{user.email}</small>
                    <div>
                      <span className="badge bg-primary text-uppercase mt-1" style={{ fontSize: '0.7rem' }}>
                        {user.role}
                      </span>
                    </div>
                  </li>
                  <li>
                    <Link className="dropdown-item py-2" to={getDashboardPath()} onClick={() => setNavOpen(false)}>
                      <i className="bi bi-speedometer2 me-2"></i>Dashboard
                    </Link>
                  </li>
                  <li>
                    <hr className="dropdown-divider" />
                  </li>
                  <li>
                    <button className="dropdown-item text-danger py-2" onClick={handleLogout}>
                      <i className="bi bi-box-arrow-right me-2"></i>Sign Out
                    </button>
                  </li>
                </ul>
              </div>
            ) : (
              <>
                <Link to="/login" className="btn btn-outline-navy btn-sm px-3 text-nowrap" onClick={() => setNavOpen(false)}>
                  Sign In
                </Link>
                <Link to="/register" className="btn btn-navy btn-sm px-3 text-nowrap" onClick={() => setNavOpen(false)}>
                  Register
                </Link>
                <Link
                  to="/register?role=EMPLOYER&redirect=%2Femployer%2Fpost-job"
                  className="btn btn-accent btn-sm px-3 text-nowrap d-none d-xl-inline-block"
                  onClick={() => setNavOpen(false)}
                >
                  <i className="bi bi-plus-circle me-1"></i>Post a Job
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
