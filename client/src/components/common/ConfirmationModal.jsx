import React from 'react';

export const ConfirmationModal = ({ show, title, message, confirmText = 'Confirm', confirmVariant = 'danger', onConfirm, onCancel, loading }) => {
  if (!show) return null;

  return (
    <div className="modal show d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1070 }}>
      <div className="modal-dialog modal-dialog-centered" style={{ maxWidth: '440px' }}>
        <div className="modal-content border-0 shadow-lg" style={{ borderRadius: '16px' }}>
          <div className="modal-body p-4 text-center">
            <div className={`text-${confirmVariant} mb-3`}>
              <i className="bi bi-exclamation-circle-fill" style={{ fontSize: '3rem' }}></i>
            </div>
            <h5 className="fw-bold mb-2">{title || 'Are you sure?'}</h5>
            <p className="text-muted small mb-4">{message}</p>
            <div className="d-flex justify-content-center gap-2">
              <button type="button" className="btn btn-outline-secondary px-3" onClick={onCancel} disabled={loading}>
                Cancel
              </button>
              <button
                type="button"
                className={`btn btn-${confirmVariant} px-4 fw-semibold`}
                onClick={onConfirm}
                disabled={loading}
              >
                {loading ? <span className="spinner-border spinner-border-sm me-1"></span> : null}
                {confirmText}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const SkeletonCard = ({ rows = 3 }) => {
  return (
    <div className="card p-4 mb-3 border-0 shadow-sm">
      <div className="d-flex align-items-center gap-3 mb-3">
        <div className="skeleton rounded-circle" style={{ width: '48px', height: '48px' }}></div>
        <div className="flex-grow-1">
          <div className="skeleton mb-2" style={{ height: '18px', width: '60%' }}></div>
          <div className="skeleton" style={{ height: '14px', width: '40%' }}></div>
        </div>
      </div>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="skeleton mb-2" style={{ height: '14px', width: `${90 - i * 15}%` }}></div>
      ))}
      <div className="d-flex gap-2 mt-3 pt-2">
        <div className="skeleton rounded-pill" style={{ width: '80px', height: '24px' }}></div>
        <div className="skeleton rounded-pill" style={{ width: '80px', height: '24px' }}></div>
      </div>
    </div>
  );
};

export default { ConfirmationModal, SkeletonCard };
