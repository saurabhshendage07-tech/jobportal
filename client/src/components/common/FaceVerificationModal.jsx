import React, { useState, useRef, useEffect } from 'react';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';

const FaceVerificationModal = ({ show, onClose, employeeId, employeeName, action = 'PUNCH_IN', onCompleted }) => {
  const [consentGiven, setConsentGiven] = useState(false);
  const [streamActive, setStreamActive] = useState(false);
  const [capturedImage, setCapturedImage] = useState(null);
  const [loading, setLoading] = useState(false);
  const [serviceStatus, setServiceStatus] = useState(null);
  const [statusMessage, setStatusMessage] = useState(null);
  const [activeTab, setActiveTab] = useState('face'); // 'face' or 'pin'
  const [pin, setPin] = useState('');
  const [allowDemoBypass, setAllowDemoBypass] = useState(false);

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const { success, error, warning } = useToast();

  useEffect(() => {
    if (show) {
      // Fetch biometric provider status
      api.get('/employer/biometric-status')
        .then((res) => {
          if (res.success) setServiceStatus(res.status);
        })
        .catch(() => {});
    } else {
      stopCamera();
      setCapturedImage(null);
      setStatusMessage(null);
    }
    return () => {
      stopCamera();
    };
  }, [show]);

  const startCamera = async () => {
    if (!consentGiven) {
      warning('Please read and check the informed biometric consent agreement first.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, facingMode: 'user' },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
      setStreamActive(true);
      setStatusMessage(null);
    } catch (err) {
      console.error('Camera access error:', err);
      error('Camera permission was denied or device not found. You may use the PIN alternative.');
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setStreamActive(false);
  };

  const captureSnapshot = () => {
    if (!videoRef.current || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const video = videoRef.current;
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    setCapturedImage(dataUrl);
    stopCamera();
  };

  const handleRetake = () => {
    setCapturedImage(null);
    startCamera();
  };

  const submitFacePunch = async () => {
    if (!capturedImage) {
      warning('Please capture your photo first.');
      return;
    }

    setLoading(true);
    setStatusMessage(null);

    try {
      const res = await api.post('/employer/attendance/face', {
        employeeId,
        imageBase64: capturedImage,
        action,
        consentGiven,
        allowDemoBypass,
      });

      if (res.success) {
        success(res.message);
        if (res.notice) {
          info(res.notice, 6000);
        }
        if (onCompleted) onCompleted(res.record);
        onClose();
      }
    } catch (err) {
      console.error('Face verification failed:', err);
      const errMsg = err.data?.message || err.message;
      setStatusMessage({
        type: 'danger',
        code: err.data?.code,
        message: errMsg,
        guidance: err.data?.guidance,
      });
    } finally {
      setLoading(false);
    }
  };

  const submitPinPunch = async (e) => {
    e.preventDefault();
    if (!pin) {
      warning('Please enter your 4-digit PIN.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.post('/employer/attendance/pin', {
        employeeId,
        pin,
        action,
      });

      if (res.success) {
        success(res.message);
        if (onCompleted) onCompleted(res.record);
        onClose();
      }
    } catch (err) {
      error(err.data?.message || 'PIN verification failed.');
    } finally {
      setLoading(false);
    }
  };

  if (!show) return null;

  return (
    <div className="modal show d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.65)', zIndex: 1060 }}>
      <div className="modal-dialog modal-dialog-centered modal-lg">
        <div className="modal-content border-0 shadow-lg" style={{ borderRadius: '16px', overflow: 'hidden' }}>
          {/* Header */}
          <div className="modal-header border-0 bg-navy text-white px-4 py-3">
            <div className="d-flex align-items-center gap-2">
              <i className="bi bi-person-bounding-box fs-4"></i>
              <div>
                <h5 className="modal-heading mb-0 fw-bold">Attendance Punch: {action.replace('_', ' ')}</h5>
                <small className="opacity-75">Employee: {employeeName || `ID #${employeeId}`}</small>
              </div>
            </div>
            <button type="button" className="btn-close btn-close-white" onClick={onClose}></button>
          </div>

          {/* Modal Navigation Tabs */}
          <div className="bg-light px-4 pt-3 border-bottom">
            <ul className="nav nav-tabs border-0">
              <li className="nav-item">
                <button
                  className={`nav-link fw-semibold border-0 ${activeTab === 'face' ? 'active bg-white text-navy' : 'text-muted'}`}
                  onClick={() => setActiveTab('face')}
                >
                  <i className="bi bi-camera me-1"></i>Face Biometric Verification
                </button>
              </li>
              <li className="nav-item">
                <button
                  className={`nav-link fw-semibold border-0 ${activeTab === 'pin' ? 'active bg-white text-navy' : 'text-muted'}`}
                  onClick={() => setActiveTab('pin')}
                >
                  <i className="bi bi-key me-1"></i>Non-Biometric PIN Alternative
                </button>
              </li>
            </ul>
          </div>

          <div className="modal-body p-4">
            {activeTab === 'face' ? (
              <div>
                {/* Informed Consent Box */}
                <div className="card bg-light border-0 p-3 mb-3">
                  <div className="form-check">
                    <input
                      className="form-check-input"
                      type="checkbox"
                      id="biometricConsentCheckbox"
                      checked={consentGiven}
                      onChange={(e) => {
                        setConsentGiven(e.target.checked);
                        if (!e.target.checked) stopCamera();
                      }}
                    />
                    <label className="form-check-label fw-semibold" htmlFor="biometricConsentCheckbox" style={{ fontSize: '0.88rem' }}>
                      I give informed consent for NextHire to capture a live camera frame to verify my attendance identity.
                    </label>
                  </div>
                  <div className="text-muted small mt-1 ms-4" style={{ fontSize: '0.78rem' }}>
                    Facial vectors are analyzed on secure servers for liveness detection and presence confirmation. In accordance with privacy standards, raw biometric templates are not stored indefinitely and you may opt for the PIN alternative at any time.
                  </div>
                </div>

                {/* Service Configuration Notice Alert */}
                {serviceStatus && !serviceStatus.configured && (
                  <div className="alert alert-warning d-flex align-items-start gap-2 py-2 mb-3" style={{ fontSize: '0.85rem' }}>
                    <i className="bi bi-exclamation-triangle-fill fs-5 mt-1 flex-shrink-0 text-warning"></i>
                    <div>
                      <strong>Verification service not configured:</strong> {serviceStatus.message}
                      <div className="mt-1">
                        <label className="form-check-label text-dark fw-semibold">
                          <input
                            type="checkbox"
                            className="form-check-input me-1"
                            checked={allowDemoBypass}
                            onChange={(e) => setAllowDemoBypass(e.target.checked)}
                          />
                          Allow development sandbox simulation for testing
                        </label>
                      </div>
                    </div>
                  </div>
                )}

                {/* Error / Status Message */}
                {statusMessage && (
                  <div className={`alert alert-${statusMessage.type} py-2 mb-3`} style={{ fontSize: '0.85rem' }}>
                    <strong>{statusMessage.message}</strong>
                    {statusMessage.guidance && <div className="mt-1 small">{statusMessage.guidance}</div>}
                  </div>
                )}

                {/* Video Stream & Snapshot Canvas */}
                <div
                  className="position-relative mx-auto bg-dark rounded-3 overflow-hidden d-flex align-items-center justify-content-center"
                  style={{ width: '100%', maxWidth: '480px', height: '320px' }}
                >
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                      display: streamActive && !capturedImage ? 'block' : 'none',
                    }}
                  />

                  {capturedImage && (
                    <img
                      src={capturedImage}
                      alt="Captured Face"
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  )}

                  {!streamActive && !capturedImage && (
                    <div className="text-center text-white p-3">
                      <i className="bi bi-camera-video-off fs-1 opacity-50 mb-2"></i>
                      <p className="small mb-2">Camera is inactive. Check consent and click Start Camera.</p>
                      <button className="btn btn-sm btn-light" onClick={startCamera} disabled={!consentGiven}>
                        <i className="bi bi-play-circle me-1"></i>Start Camera
                      </button>
                    </div>
                  )}

                  {/* Liveness Target Oval Overlay */}
                  {streamActive && !capturedImage && (
                    <div
                      style={{
                        position: 'absolute',
                        top: '50%',
                        left: '50%',
                        transform: 'translate(-50%, -50%)',
                        width: '200px',
                        height: '240px',
                        border: '2px dashed #38bdf8',
                        borderRadius: '50%',
                        pointerEvents: 'none',
                      }}
                    >
                      <div className="text-center text-white small position-absolute w-100" style={{ bottom: '-28px', textShadow: '0 1px 3px rgba(0,0,0,0.8)' }}>
                        Align your face inside the oval
                      </div>
                    </div>
                  )}
                </div>

                <canvas ref={canvasRef} style={{ display: 'none' }} />

                {/* Controls */}
                <div className="d-flex justify-content-center gap-2 mt-3">
                  {streamActive && !capturedImage && (
                    <button className="btn btn-navy" onClick={captureSnapshot}>
                      <i className="bi bi-camera-fill me-1"></i>Capture Face Frame
                    </button>
                  )}
                  {capturedImage && (
                    <>
                      <button className="btn btn-outline-secondary" onClick={handleRetake} disabled={loading}>
                        <i className="bi bi-arrow-clockwise me-1"></i>Retake
                      </button>
                      <button className="btn btn-success" onClick={submitFacePunch} disabled={loading}>
                        {loading ? (
                          <>
                            <span className="spinner-border spinner-border-sm me-1"></span>Verifying Identity...
                          </>
                        ) : (
                          <>
                            <i className="bi bi-check2-circle me-1"></i>Confirm & Punch Attendance
                          </>
                        )}
                      </button>
                    </>
                  )}
                </div>
              </div>
            ) : (
              /* Non-Biometric PIN Alternative */
              <form onSubmit={submitPinPunch} className="py-3 px-2" style={{ maxWidth: '360px', margin: '0 auto' }}>
                <div className="text-center mb-3">
                  <div className="bg-light rounded-circle d-inline-flex p-3 text-primary mb-2">
                    <i className="bi bi-shield-lock fs-2"></i>
                  </div>
                  <h6 className="fw-bold">Non-Biometric PIN Verification</h6>
                  <p className="text-muted small">Enter your 4-digit employee security PIN assigned by your employer.</p>
                </div>

                <div className="mb-3">
                  <label className="form-label small fw-semibold">4-Digit Security PIN</label>
                  <input
                    type="password"
                    maxLength={4}
                    className="form-control form-control-lg text-center fw-bold"
                    placeholder="••••"
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                    style={{ letterSpacing: '8px', fontSize: '1.5rem' }}
                    required
                  />
                  <div className="form-text text-center small">Demo default: 1234</div>
                </div>

                <button type="submit" className="btn btn-navy w-100 py-2" disabled={loading}>
                  {loading ? 'Verifying PIN...' : `Confirm ${action.replace('_', ' ')}`}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default FaceVerificationModal;
