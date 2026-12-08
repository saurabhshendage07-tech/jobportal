import React, { useState, useEffect } from 'react';
import DashboardLayout from '../../components/common/DashboardLayout';
import api from '../../services/api';

const adminNavItems = [
  { to: '/admin', end: true, label: 'Platform Analytics', icon: 'bi-speedometer2' },
  { to: '/admin/users', label: 'User Directory', icon: 'bi-people' },
  { to: '/admin/employers', label: 'Employer Verifications', icon: 'bi-patch-check' },
  { to: '/admin/jobs', label: 'Job Moderation', icon: 'bi-briefcase' },
  { to: '/admin/categories', label: 'Job Categories', icon: 'bi-tags' },
  { to: '/admin/plans', label: 'Pricing & Plans', icon: 'bi-cash-coin' },
  { to: '/admin/payments', label: 'Transactions & Invoices', icon: 'bi-receipt' },
  { to: '/admin/cms', label: 'Homepage CMS Media', icon: 'bi-sliders' },
  { to: '/admin/reports', label: 'Reported Jobs', icon: 'bi-flag' },
];

const AdminPayments = () => {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/admin/transactions')
      .then((res) => {
        if (res.success) setTransactions(res.data);
      })
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, []);

  const handleExportCsv = async () => {
    try {
      const res = await api.get('/admin/export/payments');
      const blob = res instanceof Blob
        ? res
        : new Blob([typeof res === 'string' ? res : JSON.stringify(res || [], null, 2)], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'payments-export.csv';
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Failed to export payments CSV', err);
    }
  };

  return (
    <DashboardLayout title="Payment Transactions & Billing Invoices" navItems={adminNavItems}>
      <div className="card p-4 border-0 shadow-sm">
        <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-2">
          <div>
            <h5 className="fw-bold mb-1">Razorpay Verified Transactions</h5>
            <p className="text-muted small mb-0">Audit log of all employer subscription purchases, order IDs, and generated GST invoices.</p>
          </div>
          <button className="btn btn-navy btn-sm" onClick={handleExportCsv}>
            <i className="bi bi-download me-1"></i>Export Invoices CSV
          </button>
        </div>

        {loading ? (
          <div className="text-center py-5">
            <div className="spinner-border text-primary" role="status"></div>
          </div>
        ) : transactions.length === 0 ? (
          <div className="text-center py-5 text-muted">
            <i className="bi bi-receipt fs-1 mb-2 d-block"></i>
            <h6>No payment records found</h6>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr style={{ fontSize: '0.85rem' }}>
                  <th>Invoice #</th>
                  <th>Employer / Company</th>
                  <th>Plan Tier</th>
                  <th>Amount (INR)</th>
                  <th>Payment ID</th>
                  <th>Method</th>
                  <th>Status</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((tx) => (
                  <tr key={tx.id}>
                    <td>
                      <span className="badge bg-light text-navy border font-monospace">
                        {tx.invoiceNumber || 'INV-001'}
                      </span>
                    </td>
                    <td>
                      <div className="fw-bold text-main">{tx.order?.employer?.companyName}</div>
                      <small className="text-muted">{tx.order?.employer?.user?.email}</small>
                    </td>
                    <td>
                      <span className="badge badge-soft-primary">{tx.order?.plan?.name}</span>
                    </td>
                    <td>
                      <strong className="text-success">₹{(tx.amount / 100).toLocaleString('en-IN')}</strong>
                    </td>
                    <td>
                      <small className="font-monospace text-muted">{tx.paymentId}</small>
                    </td>
                    <td>
                      <span className="badge badge-soft-secondary text-uppercase">{tx.method || 'card'}</span>
                    </td>
                    <td>
                      <span className="badge bg-success">{tx.status}</span>
                    </td>
                    <td>
                      <small className="text-muted">{new Date(tx.createdAt).toLocaleDateString()}</small>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default AdminPayments;
