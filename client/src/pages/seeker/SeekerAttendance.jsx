import React, { useState } from 'react';
import DashboardLayout from '../../components/common/DashboardLayout';
import FaceVerificationModal from '../../components/common/FaceVerificationModal';
import { useAuth } from '../../context/AuthContext';
import { seekerNavItems } from './seekerNavItems';

const SeekerAttendance = () => {
  const { user } = useAuth();
  const [showModal, setShowModal] = useState(false);
  const [actionType, setActionType] = useState('PUNCH_IN');
  const [punchLog, setPunchLog] = useState([]);

  const handleOpenPunch = (type) => {
    setActionType(type);
    setShowModal(true);
  };

  const handleCompleted = (record) => {
    setPunchLog((prev) => [
      {
        id: Date.now(),
        action: actionType,
        time: new Date().toLocaleTimeString(),
        method: record?.method || 'FACE_VERIFICATION',
      },
      ...prev,
    ]);
  };

  return (
    <DashboardLayout title="Workforce Attendance Punch" navItems={seekerNavItems}>
      <div className="card p-4 border-0 shadow-sm mb-4">
        <div className="row align-items-center g-4">
          <div className="col-lg-7">
            <span className="badge badge-soft-primary px-3 py-2 rounded-pill mb-2 fw-semibold">
              Live Workforce Attendance
            </span>
            <h4 className="fw-bold mb-2">Punch In / Out with Face or PIN</h4>
            <p className="text-muted" style={{ lineHeight: '1.7' }}>
              NextHire provides automated workforce presence verification. If you are onboarded as an authorized employee at a verified employer, you can record your presence using camera face verification or your 4-digit security PIN.
            </p>
            <div className="d-flex flex-wrap gap-3 mt-3">
              <button className="btn btn-success px-4 py-2 fw-semibold" onClick={() => handleOpenPunch('PUNCH_IN')}>
                <i className="bi bi-box-arrow-in-right me-1"></i>Check In
              </button>
              <button className="btn btn-danger px-4 py-2 fw-semibold" onClick={() => handleOpenPunch('PUNCH_OUT')}>
                <i className="bi bi-box-arrow-right me-1"></i>Check Out
              </button>
            </div>
          </div>

          <div className="col-lg-5">
            <div className="card bg-light p-4 border-0 text-center" style={{ borderRadius: '16px' }}>
              <div className="bg-white rounded-circle p-3 d-inline-flex text-primary mb-2 shadow-sm mx-auto">
                <i className="bi bi-person-bounding-box fs-2"></i>
              </div>
              <h6 className="fw-bold mb-1">Privacy & Consent First</h6>
              <p className="text-muted small mb-0">
                Face verification runs liveness detection on secure servers. You must grant explicit informed consent before camera capture or use the non-biometric PIN fallback.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Session Punch History */}
      <div className="card p-4 border-0 shadow-sm">
        <h6 className="fw-bold mb-3">Today's Punch Session History</h6>
        {punchLog.length === 0 ? (
          <p className="text-muted small mb-0">No punches recorded in this browser session yet.</p>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr className="small">
                  <th>Action</th>
                  <th>Timestamp</th>
                  <th>Verification Method</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {punchLog.map((log) => (
                  <tr key={log.id}>
                    <td>
                      <span className={`badge ${log.action === 'PUNCH_IN' ? 'bg-success' : 'bg-danger'}`}>
                        {log.action.replace('_', ' ')}
                      </span>
                    </td>
                    <td><small>{log.time}</small></td>
                    <td><small className="text-muted">{log.method}</small></td>
                    <td><span className="badge bg-soft-success text-success">Verified</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Face & PIN Verification Modal */}
      <FaceVerificationModal
        show={showModal}
        onClose={() => setShowModal(false)}
        employeeId={1} // Defaults to demo employee 1
        employeeName={user?.fullName || 'Candidate / Employee'}
        action={actionType}
        onCompleted={handleCompleted}
      />
    </DashboardLayout>
  );
};

export default SeekerAttendance;
