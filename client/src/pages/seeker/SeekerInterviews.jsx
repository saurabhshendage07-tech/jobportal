import React, { useState, useEffect } from 'react';
import DashboardLayout from '../../components/common/DashboardLayout';
import api from '../../services/api';
import { seekerNavItems } from './seekerNavItems';

const SeekerInterviews = () => {
  const [interviews, setInterviews] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/seeker/interviews')
      .then((res) => {
        if (res.success) setInterviews(Array.isArray(res.data) ? res.data : []);
      })
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, []);

  return (
    <DashboardLayout title="Interview Schedules" navItems={seekerNavItems}>
      <div className="card p-4 border-0 shadow-sm">
        <h5 className="fw-bold mb-1">Scheduled Interviews</h5>
        <p className="text-muted small mb-4">View scheduled interview times, locations, and employer video links.</p>

        {loading ? (
          <div className="text-center py-5">
            <div className="spinner-border text-primary" role="status"></div>
          </div>
        ) : interviews.length === 0 ? (
          <div className="text-center py-5 text-muted">
            <i className="bi bi-calendar-check fs-1 mb-2 d-block"></i>
            <h6>No interviews scheduled yet</h6>
            <p className="small">When employers advance your application, upcoming calls will appear here.</p>
          </div>
        ) : (
          <div className="row g-3">
            {interviews.map((int) => (
              <div key={int.id} className="col-lg-6">
                <div className="card p-4 border h-100 shadow-sm" style={{ borderRadius: '14px' }}>
                  <div className="d-flex justify-content-between align-items-start mb-2">
                    <div>
                      <span className="badge badge-soft-primary mb-1">{int.interviewType || 'Online Video'}</span>
                      <h5 className="fw-bold mb-0">{int.application?.job?.title}</h5>
                      <div className="text-muted small">{int.application?.job?.companyName}</div>
                    </div>
                    <span className="badge bg-success">{int.status}</span>
                  </div>

                  <div className="p-3 bg-light rounded-3 my-3">
                    <div className="d-flex align-items-center gap-2 mb-2">
                      <i className="bi bi-calendar-event text-primary fs-5"></i>
                      <div>
                        <strong className="d-block small">Date & Time:</strong>
                        <span className="small text-muted">{new Date(int.scheduledAt).toLocaleString()}</span>
                      </div>
                    </div>

                    <div className="d-flex align-items-center gap-2">
                      <i className="bi bi-clock text-primary fs-5"></i>
                      <div>
                        <strong className="d-block small">Duration:</strong>
                        <span className="small text-muted">{int.durationMinutes} Minutes</span>
                      </div>
                    </div>
                  </div>

                  {int.notes && (
                    <div className="small text-muted mb-3">
                      <strong>Instructions:</strong> {int.notes}
                    </div>
                  )}

                  <div className="mt-auto">
                    {/^https?:\/\//i.test(String(int.locationOrLink || '').trim()) ? (
                      <a
                        href={int.locationOrLink}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btn-navy w-100 py-2"
                      >
                        <i className="bi bi-camera-video me-1"></i>Join Video Call
                      </a>
                    ) : (
                      <div className="p-2 rounded bg-light border text-center small fw-semibold">
                        <i className="bi bi-geo-alt text-primary me-1"></i>
                        Venue: {int.locationOrLink || 'Contact Employer'}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default SeekerInterviews;
