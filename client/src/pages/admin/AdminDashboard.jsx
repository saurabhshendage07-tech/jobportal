import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import DashboardLayout from '../../components/common/DashboardLayout';
import api from '../../services/api';
import { adminNavItems } from '../../data/adminNavItems';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
} from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, ArcElement);

const AdminDashboard = () => {
  const [metrics, setMetrics] = useState(null);
  const [revenueData, setRevenueData] = useState([]);
  const [categoryData, setCategoryData] = useState([]);
  const [recentUsers, setRecentUsers] = useState([]);
  const [recentPayments, setRecentPayments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        const res = await api.get('/admin/dashboard');
        if (res.success) {
          setMetrics(res.metrics);
          setRevenueData(res.revenueChartData || []);
          setCategoryData(res.categoryDistribution || []);
          setRecentUsers(res.recentUsers || []);
          setRecentPayments(res.recentPayments || []);
        }
      } catch (err) {
        console.error('Error fetching admin dashboard:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchDashboard();
  }, []);

  const handleExportCsv = async (entity) => {
    try {
      const res = await api.get(`/admin/export/${entity}`);
      const blob = res instanceof Blob
        ? res
        : new Blob([typeof res === 'string' ? res : JSON.stringify(res || [], null, 2)], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${entity}-export.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Failed to export CSV', err);
    }
  };

  // Chart configs
  const barChartConfig = {
    labels: revenueData.map((d) => d.month),
    datasets: [
      {
        label: 'Revenue (INR)',
        data: revenueData.map((d) => d.revenue),
        backgroundColor: '#0f2a4a',
        borderRadius: 6,
      },
    ],
  };

  const doughnutChartConfig = {
    labels: categoryData.map((c) => c.name),
    datasets: [
      {
        data: categoryData.map((c) => c.count),
        backgroundColor: [
          '#0f2a4a',
          '#0284c7',
          '#10b981',
          '#f59e0b',
          '#8b5cf6',
          '#ec4899',
          '#64748b',
          '#06b6d4',
        ],
      },
    ],
  };

  return (
    <DashboardLayout title="Administration & Governance Overview" navItems={adminNavItems}>
      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-primary" role="status"></div>
        </div>
      ) : (
        <div className="d-flex flex-column gap-4">
          {/* Header Action Strip */}
          <div className="card p-4 border-0 shadow-sm">
            <div className="d-flex justify-content-between align-items-center flex-wrap gap-3">
              <div>
                <h4 className="fw-bold mb-1">Platform Control Center</h4>
                <p className="text-muted small mb-0">System metrics, financial reporting, and compliance oversight.</p>
              </div>

              {/* CSV Export Buttons */}
              <div className="d-flex flex-wrap gap-2">
                <button className="btn btn-outline-secondary btn-sm" onClick={() => handleExportCsv('users')}>
                  <i className="bi bi-download me-1"></i>Export Users CSV
                </button>
                <button className="btn btn-outline-secondary btn-sm" onClick={() => handleExportCsv('jobs')}>
                  <i className="bi bi-download me-1"></i>Export Jobs CSV
                </button>
                <button className="btn btn-navy btn-sm" onClick={() => handleExportCsv('payments')}>
                  <i className="bi bi-file-earmark-spreadsheet me-1"></i>Export Payments CSV
                </button>
              </div>
            </div>
          </div>

          {/* KPI Metrics Cards */}
          <div className="row g-3">
            <div className="col-lg-3 col-sm-6">
              <div className="card p-3 border-0 shadow-sm">
                <div className="d-flex justify-content-between align-items-center mb-1">
                  <small className="text-muted fw-semibold">Total Users</small>
                  <i className="bi bi-people text-primary fs-5"></i>
                </div>
                <h3 className="fw-bold mb-0 text-navy">{metrics?.totalUsers || 0}</h3>
                <small className="text-muted" style={{ fontSize: '0.75rem' }}>
                  {metrics?.totalSeekers} Candidates • {metrics?.totalEmployers} Employers
                </small>
              </div>
            </div>

            <div className="col-lg-3 col-sm-6">
              <div className="card p-3 border-0 shadow-sm">
                <div className="d-flex justify-content-between align-items-center mb-1">
                  <small className="text-muted fw-semibold">Active Jobs</small>
                  <i className="bi bi-briefcase text-success fs-5"></i>
                </div>
                <h3 className="fw-bold mb-0 text-success">{metrics?.activeJobs || 0}</h3>
                <small className="text-muted" style={{ fontSize: '0.75rem' }}>
                  {metrics?.pendingJobs || 0} Pending Approvals
                </small>
              </div>
            </div>

            <div className="col-lg-3 col-sm-6">
              <div className="card p-3 border-0 shadow-sm">
                <div className="d-flex justify-content-between align-items-center mb-1">
                  <small className="text-muted fw-semibold">Total Applications</small>
                  <i className="bi bi-send text-info fs-5"></i>
                </div>
                <h3 className="fw-bold mb-0 text-info">{metrics?.totalApplications || 0}</h3>
                <small className="text-muted" style={{ fontSize: '0.75rem' }}>Across all categories</small>
              </div>
            </div>

            <div className="col-lg-3 col-sm-6">
              <div className="card p-3 border-0 shadow-sm">
                <div className="d-flex justify-content-between align-items-center mb-1">
                  <small className="text-muted fw-semibold">Platform Revenue (INR)</small>
                  <i className="bi bi-currency-rupee text-warning fs-5"></i>
                </div>
                <h3 className="fw-bold mb-0 text-navy">
                  ₹{(metrics?.totalRevenueInr || 0).toLocaleString('en-IN')}
                </h3>
                <small className="text-muted" style={{ fontSize: '0.75rem' }}>
                  {metrics?.paidJobOrders || 0} Paid Subscription Orders
                </small>
              </div>
            </div>
          </div>

          {/* Charts Row */}
          <div className="row g-4">
            <div className="col-lg-8">
              <div className="card p-4 border-0 shadow-sm h-100">
                <h6 className="fw-bold mb-3">Monthly Subscription Revenue (INR)</h6>
                <div style={{ height: '280px' }}>
                  <Bar
                    data={barChartConfig}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      plugins: { legend: { display: false } },
                    }}
                  />
                </div>
              </div>
            </div>

            <div className="col-lg-4">
              <div className="card p-4 border-0 shadow-sm h-100">
                <h6 className="fw-bold mb-3">Job Openings by Category</h6>
                <div style={{ height: '240px' }} className="d-flex align-items-center justify-content-center">
                  <Doughnut
                    data={doughnutChartConfig}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      plugins: { legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 10 } } } },
                    }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Recent Activity: Users & Payments */}
          <div className="row g-4">
            {/* Recent Users */}
            <div className="col-lg-6">
              <div className="card p-4 border-0 shadow-sm h-100">
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <h6 className="fw-bold mb-0">Newly Registered Accounts</h6>
                  <Link to="/admin/users" className="small text-decoration-none">View All</Link>
                </div>
                <div className="table-responsive">
                  <table className="table table-hover align-middle mb-0">
                    <thead className="table-light">
                      <tr className="small">
                        <th>User</th>
                        <th>Role</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recentUsers.map((u) => (
                        <tr key={u.id}>
                          <td>
                            <div className="fw-semibold small">{u.fullName}</div>
                            <small className="text-muted">{u.email}</small>
                          </td>
                          <td>
                            <span className={`badge ${u.role === 'EMPLOYER' ? 'bg-primary' : 'bg-success'}`}>
                              {u.role}
                            </span>
                          </td>
                          <td>
                            <span className={`badge ${u.isActive ? 'badge-soft-success' : 'badge-soft-danger'}`}>
                              {u.isActive ? 'Active' : 'Suspended'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Recent Payments */}
            <div className="col-lg-6">
              <div className="card p-4 border-0 shadow-sm h-100">
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <h6 className="fw-bold mb-0">Recent Paid Transactions</h6>
                  <Link to="/admin/payments" className="small text-decoration-none">View All</Link>
                </div>
                <div className="table-responsive">
                  <table className="table table-hover align-middle mb-0">
                    <thead className="table-light">
                      <tr className="small">
                        <th>Invoice / Employer</th>
                        <th>Plan</th>
                        <th>Amount</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recentPayments.map((p) => (
                        <tr key={p.id}>
                          <td>
                            <div className="fw-semibold small">{p.invoiceNumber || 'INV-001'}</div>
                            <small className="text-muted">{p.order?.employer?.companyName || 'Employer'}</small>
                          </td>
                          <td>
                            <small className="fw-semibold">{p.order?.plan?.name || 'Subscription'}</small>
                          </td>
                          <td>
                            <small className="text-success fw-bold">₹{(p.amount / 100).toLocaleString('en-IN')}</small>
                          </td>
                          <td>
                            <span className="badge bg-success">Success</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
};

export default AdminDashboard;
