import React, { useState, useEffect } from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import api from '../../services/api';

const DashboardLayout = ({ title, navItems, children }) => {
  const { user, logout, unreadCount, refreshUser } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [notifDropdownOpen, setNotifDropdownOpen] = useState(false);

  useEffect(() => {
    const fetchNotifications = async () => {
      try {
        const res = await api.get('/notifications');
        if (res.success) {
          setNotifications(res.data);
        }
      } catch (e) {
        // ignore
      }
    };
    fetchNotifications();
  }, []);

  const handleMarkAllRead = async () => {
    try {
      await api.put('/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      refreshUser();
    } catch (e) {}
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const getRoleBadgeColor = () => {
    if (user?.role === 'ADMIN') return 'bg-danger';
    if (user?.role === 'EMPLOYER') return 'bg-primary';
    return 'bg-success';
  };

  return (
    <div className="dashboard-layout">
      {/* Sidebar Overlay on mobile */}
      {mobileOpen && (
        <div
          className="position-fixed top-0 start-0 w-100 h-100 bg-dark bg-opacity-50"
          style={{ zIndex: 99 }}
          onClick={() => setMobileOpen(false)}
        ></div>
      )}

      {/* Sidebar */}
      <aside className={`dashboard-sidebar ${collapsed ? 'collapsed' : ''} ${mobileOpen ? 'mobile-open' : ''}`}>
        {/* Sidebar Brand Header */}
        <div className="p-3 border-bottom d-flex align-items-center justify-content-between" style={{ height: '70px' }}>
          <Link to="/" className="d-flex align-items-center gap-2 text-decoration-none">
            <div
              className="brand-mark"
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '10px',
              }}
            >
              N
            </div>
            {!collapsed && (
              <div>
                <span className="fw-bold fs-5 sidebar-header-title nav-brand-text">NextHire</span>
                <span className={`badge ${getRoleBadgeColor()} ms-2 sidebar-header-title`} style={{ fontSize: '0.65rem' }}>
                  {user?.role}
                </span>
              </div>
            )}
          </Link>
          <button
            className="btn btn-sm btn-link text-muted d-none d-md-block p-0"
            onClick={() => setCollapsed(!collapsed)}
            title={collapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
          >
            <i className={`bi ${collapsed ? 'bi-chevron-double-right' : 'bi-chevron-double-left'} fs-5`}></i>
          </button>
        </div>

        {/* Sidebar Navigation Links */}
        <div className="py-3 flex-grow-1">
          {navItems.map((item, idx) => (
            <NavLink
              key={idx}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `sidebar-nav-link ${isActive ? 'active' : ''}`}
              onClick={() => setMobileOpen(false)}
              title={collapsed ? item.label : undefined}
            >
              <i className={`bi ${item.icon} fs-5`}></i>
              {!collapsed && <span className="sidebar-text">{item.label}</span>}
              {!collapsed && item.badge !== undefined && item.badge > 0 && (
                <span className="badge rounded-pill bg-danger ms-auto" style={{ fontSize: '0.7rem' }}>
                  {item.badge}
                </span>
              )}
            </NavLink>
          ))}
        </div>

        {/* Sidebar Footer info */}
        <div className="p-3 border-top mt-auto">
          <Link to="/" className="sidebar-nav-link text-muted m-0 p-2">
            <i className="bi bi-box-arrow-up-right fs-5"></i>
            {!collapsed && <span className="sidebar-text">Public Website</span>}
          </Link>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="dashboard-content">
        {/* Dashboard Top Navbar */}
        <header className="dashboard-navbar justify-content-between">
          <div className="d-flex align-items-center gap-3">
            <button
              className="btn btn-sm btn-outline-secondary d-md-none"
              onClick={() => setMobileOpen(!mobileOpen)}
              aria-label="Toggle mobile menu"
            >
              <i className="bi bi-list fs-5"></i>
            </button>
            <h5 className="mb-0 fw-bold">{title || 'Dashboard'}</h5>
          </div>

          <div className="d-flex align-items-center gap-3">
            {/* Theme Toggle */}
            <button
              onClick={toggleTheme}
              className="btn btn-sm btn-outline-secondary rounded-circle d-flex align-items-center justify-content-center"
              style={{ width: '36px', height: '36px' }}
              title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              <i className={`bi ${isDark ? 'bi-sun-fill text-warning' : 'bi-moon-stars-fill'}`}></i>
            </button>

            {/* Notifications Dropdown */}
            <div className="position-relative">
              <button
                className="btn btn-sm btn-outline-secondary rounded-circle position-relative d-flex align-items-center justify-content-center"
                style={{ width: '36px', height: '36px' }}
                onClick={() => setNotifDropdownOpen(!notifDropdownOpen)}
                title="Notifications"
              >
                <i className="bi bi-bell fs-6"></i>
                {unreadCount > 0 && (
                  <span className="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger" style={{ fontSize: '0.65rem' }}>
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifDropdownOpen && (
                <div
                  className="dropdown-menu show shadow-lg border-0 p-0 position-absolute end-0 mt-2"
                  style={{ width: '320px', zIndex: 1000, borderRadius: '12px' }}
                >
                  <div className="p-3 border-bottom d-flex justify-content-between align-items-center">
                    <h6 className="mb-0 fw-bold">Notifications</h6>
                    {unreadCount > 0 && (
                      <button className="btn btn-sm btn-link p-0 text-decoration-none" style={{ fontSize: '0.8rem' }} onClick={handleMarkAllRead}>
                        Mark all as read
                      </button>
                    )}
                  </div>
                  <div style={{ maxHeight: '300px', overflowY: 'auto' }}>
                    {notifications.length === 0 ? (
                      <div className="p-4 text-center text-muted" style={{ fontSize: '0.9rem' }}>
                        No notifications yet.
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          className={`p-3 border-bottom ${n.isRead ? '' : 'bg-light'}`}
                          style={{ fontSize: '0.85rem' }}
                        >
                          <div className="fw-semibold text-truncate">{n.title}</div>
                          <div className="text-muted small mt-1">{n.message}</div>
                          <small className="text-muted" style={{ fontSize: '0.75rem' }}>
                            {new Date(n.createdAt).toLocaleDateString()}
                          </small>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Profile Dropdown */}
            <div className="dropdown">
              <button
                className="btn btn-sm btn-outline-navy dropdown-toggle d-flex align-items-center gap-2"
                type="button"
                data-bs-toggle="dropdown"
                aria-expanded="false"
              >
                <i className="bi bi-person-circle fs-6"></i>
                <span className="d-none d-sm-inline">{user?.fullName ? user.fullName.split(' ')[0] : 'Profile'}</span>
              </button>
              <ul className="dropdown-menu dropdown-menu-end shadow border-0 mt-2">
                <li className="px-3 py-2 border-bottom">
                  <div className="fw-bold">{user?.fullName}</div>
                  <small className="text-muted">{user?.email}</small>
                </li>
                <li>
                  <button className="dropdown-item text-danger py-2" onClick={handleLogout}>
                    <i className="bi bi-box-arrow-right me-2"></i>Sign Out
                  </button>
                </li>
              </ul>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="dashboard-main">{children}</main>
      </div>
    </div>
  );
};

export default DashboardLayout;
