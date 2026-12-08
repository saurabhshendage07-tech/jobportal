import React, { useState, useEffect } from 'react';
import DashboardLayout from '../../components/common/DashboardLayout';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { adminNavItems } from '../../data/adminNavItems';

const AdminEmployers = () => {
  const [employers, setEmployers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedEmployer, setSelectedEmployer] = useState(null);
  const [reviewNotes, setReviewNotes] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const { success, error } = useToast();

  const fetchEmployers = async () => {
    setLoading(true);
    try {
      const endpoint = statusFilter ? `/admin/employers?status=${statusFilter}` : '/admin/employers';
      const res = await api.get(endpoint);
      if (res.success) {
        setEmployers(res.data);
      }
    } catch (err) {
      console.error('Error fetching employers:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEmployers();
  }, [statusFilter]);

  const handleReviewDecision = async (status) => {
    if (!selectedEmployer) return;
    setSubmittingReview(true);
    try {
      const res = await api.put(`/admin/employers/${selectedEmployer.id}/review`, {
        status,
        notes: reviewNotes,
      });

      if (res.success) {
        success(res.message);
        setSelectedEmployer(null);
        setReviewNotes('');
        fetchEmployers();
      }
    } catch (err) {
      error('Failed to submit verification review.');
    } finally {
      setSubmittingReview(false);
    }
  };

  const parseDocs = (docs) => {
    if (!docs) return null;
    try {
      return JSON.parse(docs);
    } catch (e) {
      return { raw: docs };
    }
  };

  return (
    <DashboardLayout title="Employer Verifications & Trust Badges" navItems={adminNavItems}>
      <div className="card p-4 border-0 shadow-sm">
        <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-2">
          <div>
            <h5 className="fw-bold mb-1">Company Credential Reviews</h5>
            <p className="text-muted small mb-0">Approve or reject employer business documents to award verified trust badges.</p>
          </div>

          <select
            className="form-select form-select-sm"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            style={{ width: '180px' }}
          >
            <option value="">All Verification States</option>
            <option value="PENDING">Pending Review</option>
            <option value="APPROVED">Approved Verified</option>
            <option value="REJECTED">Rejected</option>
          </select>
        </div>

        {loading ? (
          <div className="text-center py-5">
            <div className="spinner-border text-primary" role="status"></div>
          </div>
        ) : employers.length === 0 ? (
          <div className="text-center py-5 text-muted">
            <i className="bi bi-patch-check fs-1 mb-2 d-block"></i>
            <h6>No employers found</h6>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr style={{ fontSize: '0.85rem' }}>
                  <th>Company Name</th>
                  <th>Hiring Contact</th>
                  <th>Industry & City</th>
                  <th>Active Jobs</th>
                  <th>Verification Status</th>
                  <th className="text-end">Review</th>
                </tr>
              </thead>
              <tbody>
                {employers.map((emp) => (
                  <tr key={emp.id}>
                    <td>
                      <div className="fw-bold text-main d-flex align-items-center gap-1">
                        {emp.companyName}
                        {emp.verificationStatus === 'APPROVED' && (
                          <i className="bi bi-patch-check-fill text-primary" title="Verified Badge Active"></i>
                        )}
                      </div>
                      <small className="text-muted">{emp.businessEmail || 'No email'}</small>
                    </td>

                    <td>
                      <div className="small fw-semibold">{emp.user?.fullName}</div>
                      <small className="text-muted">{emp.user?.phone || 'No phone'}</small>
                    </td>

                    <td>
                      <div className="small">{emp.industry || 'Technology'}</div>
                      <small className="text-muted">{emp.city || 'India'}</small>
                    </td>

                    <td>
                      <span className="badge badge-soft-primary">{emp._count?.jobs || 0} Jobs</span>
                    </td>

                    <td>
                      <span
                        className={`badge ${
                          emp.verificationStatus === 'APPROVED'
                            ? 'badge-soft-success'
                            : emp.verificationStatus === 'REJECTED'
                            ? 'badge-soft-danger'
                            : 'badge-soft-warning'
                        }`}
                      >
                        {emp.verificationStatus}
                      </span>
                    </td>

                    <td className="text-end">
                      <button
                        className="btn btn-sm btn-outline-navy px-3"
                        onClick={() => {
                          setSelectedEmployer(emp);
                          setReviewNotes(emp.verificationNotes || '');
                        }}
                      >
                        Inspect Docs
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Review Modal */}
      {selectedEmployer && (
        <div className="modal show d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.6)', zIndex: 1060 }}>
          <div className="modal-dialog modal-dialog-centered modal-lg">
            <div className="modal-content border-0 shadow-lg" style={{ borderRadius: '16px' }}>
              <div className="modal-header border-bottom px-4 py-3">
                <h5 className="modal-title fw-bold">
                  Review Verification: {selectedEmployer.companyName}
                </h5>
                <button type="button" className="btn-close" onClick={() => setSelectedEmployer(null)}></button>
              </div>

              <div className="modal-body p-4">
                <div className="row g-3 mb-4">
                  <div className="col-md-6">
                    <small className="text-muted d-block">Authorized Signatory</small>
                    <strong>{selectedEmployer.user?.fullName}</strong>
                  </div>
                  <div className="col-md-6">
                    <small className="text-muted d-block">Official Email</small>
                    <strong>{selectedEmployer.businessEmail || selectedEmployer.user?.email}</strong>
                  </div>
                  <div className="col-md-6">
                    <small className="text-muted d-block">Operating Address</small>
                    <span>{selectedEmployer.address || 'Address not listed'}</span>
                  </div>
                  <div className="col-md-6">
                    <small className="text-muted d-block">Company Website</small>
                    <a href={selectedEmployer.website} target="_blank" rel="noreferrer">
                      {selectedEmployer.website || 'No website'}
                    </a>
                  </div>
                </div>

                {/* Submitted Documents Inspection */}
                <h6 className="fw-bold mb-2 border-bottom pb-2">Submitted Identification Records</h6>
                {selectedEmployer.verificationDocs ? (
                  <div className="p-3 bg-light rounded-3 mb-4">
                    {(() => {
                      const docs = parseDocs(selectedEmployer.verificationDocs);
                      return (
                        <div className="row g-2">
                          <div className="col-sm-4">
                            <small className="text-muted d-block">GSTIN Number</small>
                            <strong className="text-navy">{docs?.gst || 'Not provided'}</strong>
                          </div>
                          <div className="col-sm-4">
                            <small className="text-muted d-block">CIN Number</small>
                            <strong className="text-navy">{docs?.cin || 'Not provided'}</strong>
                          </div>
                          <div className="col-sm-4">
                            <small className="text-muted d-block">PAN Number</small>
                            <strong className="text-navy">{docs?.pan || 'Not provided'}</strong>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                ) : (
                  <div className="alert alert-warning small mb-4">
                    <i className="bi bi-info-circle me-1"></i>No corporate registration documents submitted yet.
                  </div>
                )}

                <div className="mb-3">
                  <label className="form-label small fw-semibold">Reviewer Notes (Sent to Employer)</label>
                  <textarea
                    className="form-control form-control-sm"
                    rows={3}
                    placeholder="Enter audit rationale (e.g. GSTIN matched with Ministry records / Invalid PAN submitted)..."
                    value={reviewNotes}
                    onChange={(e) => setReviewNotes(e.target.value)}
                  />
                </div>
              </div>

              <div className="modal-footer border-top px-4 py-3 d-flex justify-content-between">
                <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setSelectedEmployer(null)}>
                  Close
                </button>
                <div className="d-flex gap-2">
                  <button
                    type="button"
                    className="btn btn-danger btn-sm px-3"
                    onClick={() => handleReviewDecision('REJECTED')}
                    disabled={submittingReview}
                  >
                    Reject Verification
                  </button>
                  <button
                    type="button"
                    className="btn btn-success btn-sm px-4 fw-bold"
                    onClick={() => handleReviewDecision('APPROVED')}
                    disabled={submittingReview}
                  >
                    <i className="bi bi-patch-check-fill me-1"></i>Approve & Grant Badge
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
};

export default AdminEmployers;
