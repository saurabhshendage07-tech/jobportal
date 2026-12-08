import React, { useState, useEffect } from 'react';
import DashboardLayout from '../../components/common/DashboardLayout';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { adminNavItems } from '../../data/adminNavItems';

const AdminUsers = () => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });

  const { success, error } = useToast();

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const q = new URLSearchParams();
      if (roleFilter) q.set('role', roleFilter);
      if (statusFilter) q.set('status', statusFilter);
      if (search) q.set('q', search);
      q.set('page', page.toString());
      q.set('limit', '12');

      const res = await api.get(`/admin/users?${q.toString()}`);
      if (res.success) {
        setUsers(res.users);
        setPagination(res.pagination);
      }
    } catch (err) {
      console.error('Error fetching users:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [roleFilter, statusFilter, page]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    fetchUsers();
  };

  const handleToggleStatus = async (user) => {
    const newStatus = !user.isActive;
    try {
      const res = await api.put(`/admin/users/${user.id}/status`, { isActive: newStatus });
      if (res.success) {
        success(res.message);
        setUsers((prev) => prev.map((u) => (u.id === user.id ? { ...u, isActive: newStatus } : u)));
      }
    } catch (err) {
      error('Failed to update status.');
    }
  };

  return (
    <DashboardLayout title="User Management & Access Control" navItems={adminNavItems}>
      <div className="card p-4 border-0 shadow-sm">
        {/* Filters */}
        <div className="row g-3 align-items-center mb-4">
          <div className="col-md-3">
            <select
              className="form-select form-select-sm"
              value={roleFilter}
              onChange={(e) => { setRoleFilter(e.target.value); setPage(1); }}
            >
              <option value="">All Account Roles</option>
              <option value="ADMIN">Super Admins</option>
              <option value="EMPLOYER">Employers</option>
              <option value="SEEKER">Job Seekers</option>
            </select>
          </div>

          <div className="col-md-3">
            <select
              className="form-select form-select-sm"
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
            >
              <option value="">All Statuses</option>
              <option value="ACTIVE">Active Only</option>
              <option value="SUSPENDED">Suspended Only</option>
            </select>
          </div>

          <div className="col-md-6">
            <form onSubmit={handleSearchSubmit} className="input-group input-group-sm">
              <input
                type="text"
                className="form-control"
                placeholder="Search user by name or email..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <button className="btn btn-navy" type="submit">
                Search
              </button>
            </form>
          </div>
        </div>

        {loading ? (
          <div className="text-center py-5">
            <div className="spinner-border text-primary" role="status"></div>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr style={{ fontSize: '0.85rem' }}>
                  <th>User Details</th>
                  <th>Role</th>
                  <th>Associated Profile</th>
                  <th>Status</th>
                  <th>Registered</th>
                  <th className="text-end">Action</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <div className="fw-bold text-main">{u.fullName}</div>
                      <small className="text-muted">{u.email}</small>
                    </td>

                    <td>
                      <span className={`badge ${u.role === 'ADMIN' ? 'bg-danger' : u.role === 'EMPLOYER' ? 'bg-primary' : 'bg-success'}`}>
                        {u.role}
                      </span>
                    </td>

                    <td>
                      {u.employerProfile ? (
                        <div>
                          <small className="fw-semibold text-main">{u.employerProfile.companyName}</small>
                          <span className={`badge ms-1 ${u.employerProfile.verificationStatus === 'APPROVED' ? 'badge-soft-success' : 'badge-soft-warning'}`} style={{ fontSize: '0.65rem' }}>
                            {u.employerProfile.verificationStatus}
                          </span>
                        </div>
                      ) : u.seekerProfile ? (
                        <small className="text-muted">
                          Candidate Profile ({u.seekerProfile.profileCompletion}%)
                        </small>
                      ) : (
                        <small className="text-muted">System Administrator</small>
                      )}
                    </td>

                    <td>
                      <span className={`badge ${u.isActive ? 'badge-soft-success' : 'badge-soft-danger'}`}>
                        {u.isActive ? 'Active' : 'Suspended'}
                      </span>
                    </td>

                    <td>
                      <small className="text-muted">{new Date(u.createdAt).toLocaleDateString()}</small>
                    </td>

                    <td className="text-end">
                      {u.role !== 'ADMIN' && (
                        <button
                          className={`btn btn-sm ${u.isActive ? 'btn-outline-danger' : 'btn-outline-success'} px-2 py-1`}
                          style={{ fontSize: '0.75rem' }}
                          onClick={() => handleToggleStatus(u)}
                        >
                          {u.isActive ? 'Suspend' : 'Activate'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div className="d-flex justify-content-center mt-4">
            <nav>
              <ul className="pagination pagination-sm">
                <li className={`page-item ${page <= 1 ? 'disabled' : ''}`}>
                  <button className="page-link" onClick={() => setPage((p) => p - 1)}>Prev</button>
                </li>
                {Array.from({ length: pagination.totalPages }).map((_, i) => (
                  <li key={i} className={`page-item ${page === i + 1 ? 'active' : ''}`}>
                    <button className="page-link" onClick={() => setPage(i + 1)}>{i + 1}</button>
                  </li>
                ))}
                <li className={`page-item ${page >= pagination.totalPages ? 'disabled' : ''}`}>
                  <button className="page-link" onClick={() => setPage((p) => p + 1)}>Next</button>
                </li>
              </ul>
            </nav>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default AdminUsers;
