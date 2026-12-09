import React from 'react';
import { Navigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const ProtectedRoute = ({ children, allowedRoles }) => {
  const { user, loading, isAuthenticated } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="d-flex justify-content-center align-items-center" style={{ minHeight: '80vh' }}>
        <div className="spinner-border text-primary" role="status">
          <span className="visually-hidden">Loading...</span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    const redirectTarget = encodeURIComponent(`${location.pathname}${location.search}`);
    if (allowedRoles?.length === 1 && allowedRoles[0] === 'ADMIN') {
      return <Navigate to={`/login?mode=admin&redirect=${redirectTarget}`} replace />;
    }
    const targetRole = allowedRoles?.includes('EMPLOYER') ? 'EMPLOYER' : 'SEEKER';
    return <Navigate to={`/register?role=${targetRole}&redirect=${redirectTarget}`} replace />;
  }

  if (user.role !== 'ADMIN' && !user.emailVerified) {
    return <Navigate to={`/login?redirect=${encodeURIComponent(location.pathname)}`} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return (
      <div className="container py-5 text-center">
        <div className="card shadow-sm p-5 mx-auto" style={{ maxWidth: '540px' }}>
          <div className="text-warning mb-3">
            <i className="bi bi-shield-lock-fill" style={{ fontSize: '3rem' }}></i>
          </div>
          <h3 className="fw-bold mb-2">Access Restricted</h3>
          <p className="text-muted mb-4">
            This dashboard area is reserved for <strong>{allowedRoles.join(' or ')}</strong> accounts.
            You are currently signed in as a <strong>{user.role}</strong> ({user.email}).
          </p>
          <div className="d-flex justify-content-center gap-3">
            <Link
              to={user.role === 'ADMIN' ? '/admin' : user.role === 'EMPLOYER' ? '/employer' : '/seeker'}
              className="btn btn-navy"
            >
              Go to My Dashboard
            </Link>
            <Link to="/" className="btn btn-outline-secondary">
              Back to Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return children;
};

export default ProtectedRoute;
