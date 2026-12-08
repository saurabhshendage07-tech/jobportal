import React, { useState, useEffect } from 'react';
import DashboardLayout from '../../components/common/DashboardLayout';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { adminNavItems } from '../../data/adminNavItems';

const AdminCMS = () => {
  const [videoForm, setVideoForm] = useState({
    title: '',
    description: '',
    videoUrl: '',
    posterUrl: '',
    durationText: '1:00 min',
  });
  const [slides, setSlides] = useState([]);
  const [editingSlide, setEditingSlide] = useState(null);
  const [slideForm, setSlideForm] = useState({
    title: '',
    subtitle: '',
    imageUrl: '',
    ctaText: 'Explore Jobs',
    ctaLink: '/jobs',
  });
  const [loading, setLoading] = useState(true);
  const [savingVideo, setSavingVideo] = useState(false);

  const { success, error } = useToast();

  const fetchCMS = async () => {
    try {
      const res = await api.get('/admin/cms');
      if (res.success) {
        if (res.promoVideo) setVideoForm(res.promoVideo);
        if (res.slides) setSlides(res.slides);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCMS();
  }, []);

  const handleSaveVideo = async (e) => {
    e.preventDefault();
    setSavingVideo(true);
    try {
      const res = await api.put('/admin/cms/video', videoForm);
      if (res.success) success('Promotional video configuration saved.');
    } catch (err) {
      error('Failed to save promotional video.');
    } finally {
      setSavingVideo(false);
    }
  };

  const handleOpenEditSlide = (slide) => {
    setEditingSlide(slide);
    setSlideForm({
      title: slide.title,
      subtitle: slide.subtitle || '',
      imageUrl: slide.imageUrl,
      ctaText: slide.ctaText || 'Explore Jobs',
      ctaLink: slide.ctaLink || '/jobs',
    });
  };

  const handleSaveSlide = async (e) => {
    e.preventDefault();
    try {
      const res = await api.put(`/admin/cms/carousel/${editingSlide.id}`, slideForm);
      if (res.success) {
        success('Slide updated successfully.');
        setEditingSlide(null);
        fetchCMS();
      }
    } catch (err) {
      error('Failed to update slide.');
    }
  };

  return (
    <DashboardLayout title="Homepage Content Management (CMS)" navItems={adminNavItems}>
      <div className="row g-4">
        {/* Section 1: Promotional Video Configuration */}
        <div className="col-lg-6">
          <div className="card p-4 border-0 shadow-sm h-100">
            <div className="d-flex align-items-center gap-2 mb-3 border-bottom pb-2">
              <i className="bi bi-play-btn fs-4 text-primary"></i>
              <h5 className="fw-bold mb-0">60-Second Promotional Video</h5>
            </div>
            <p className="text-muted small mb-3">
              Configure the recruitment overview video featured on the public homepage.
            </p>

            <form onSubmit={handleSaveVideo}>
              <div className="mb-3">
                <label className="form-label small fw-semibold">Heading Title</label>
                <input
                  type="text"
                  className="form-control form-control-sm"
                  value={videoForm.title}
                  onChange={(e) => setVideoForm({ ...videoForm, title: e.target.value })}
                  required
                />
              </div>

              <div className="mb-3">
                <label className="form-label small fw-semibold">Description Text</label>
                <textarea
                  className="form-control form-control-sm"
                  rows={3}
                  value={videoForm.description}
                  onChange={(e) => setVideoForm({ ...videoForm, description: e.target.value })}
                />
              </div>

              <div className="mb-3">
                <div className="d-flex justify-content-between align-items-center mb-1">
                  <label className="form-label small fw-semibold mb-0">Video URL (MP4, YouTube, or Built-in) *</label>
                  <button
                    type="button"
                    className="btn btn-link btn-sm p-0 text-decoration-none"
                    onClick={() => setVideoForm({ ...videoForm, videoUrl: 'builtin://nexthire-overview' })}
                  >
                    Use Built-in NextHire Video
                  </button>
                </div>
                <input
                  type="text"
                  className="form-control form-control-sm"
                  value={videoForm.videoUrl}
                  onChange={(e) => setVideoForm({ ...videoForm, videoUrl: e.target.value })}
                  required
                />
              </div>

              <div className="mb-3">
                <label className="form-label small fw-semibold">Poster Image URL *</label>
                <input
                  type="url"
                  className="form-control form-control-sm"
                  value={videoForm.posterUrl}
                  onChange={(e) => setVideoForm({ ...videoForm, posterUrl: e.target.value })}
                  required
                />
              </div>

              <div className="mb-4">
                <label className="form-label small fw-semibold">Duration Label</label>
                <input
                  type="text"
                  className="form-control form-control-sm"
                  value={videoForm.durationText}
                  onChange={(e) => setVideoForm({ ...videoForm, durationText: e.target.value })}
                />
              </div>

              <button type="submit" className="btn btn-navy btn-sm px-4" disabled={savingVideo}>
                {savingVideo ? 'Updating Video...' : 'Save Video Configuration'}
              </button>
            </form>
          </div>
        </div>

        {/* Section 2: Exactly 3 Carousel Slides Management */}
        <div className="col-lg-6">
          <div className="card p-4 border-0 shadow-sm h-100">
            <div className="d-flex align-items-center gap-2 mb-3 border-bottom pb-2">
              <i className="bi bi-images fs-4 text-primary"></i>
              <h5 className="fw-bold mb-0">Three-Image Moving Carousel</h5>
            </div>
            <p className="text-muted small mb-3">
              Manage the 3 rotating promotional slides on the public homepage.
            </p>

            {loading ? (
              <div className="text-center py-4">
                <div className="spinner-border text-primary" role="status"></div>
              </div>
            ) : (
              <div className="d-flex flex-column gap-3">
                {slides.map((slide, idx) => (
                  <div key={slide.id} className="p-3 bg-light rounded-3 border d-flex justify-content-between align-items-start">
                    <div className="d-flex gap-3 align-items-center">
                      <img
                        src={slide.imageUrl}
                        alt={slide.title}
                        className="rounded"
                        style={{ width: '80px', height: '54px', objectFit: 'cover' }}
                      />
                      <div>
                        <span className="badge bg-primary mb-1">Slide #{idx + 1}</span>
                        <h6 className="fw-bold mb-1 small text-truncate" style={{ maxWidth: '240px' }}>
                          {slide.title}
                        </h6>
                        <small className="text-muted d-block">{slide.ctaText} ({slide.ctaLink})</small>
                      </div>
                    </div>

                    <button
                      className="btn btn-sm btn-outline-navy flex-shrink-0"
                      onClick={() => handleOpenEditSlide(slide)}
                    >
                      <i className="bi bi-pencil me-1"></i>Edit
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Slide Edit Modal */}
      {editingSlide && (
        <div className="modal show d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1060 }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content border-0 shadow-lg" style={{ borderRadius: '16px' }}>
              <div className="modal-header border-bottom px-4 py-3">
                <h5 className="modal-title fw-bold">Edit Carousel Slide</h5>
                <button type="button" className="btn-close" onClick={() => setEditingSlide(null)}></button>
              </div>

              <form onSubmit={handleSaveSlide}>
                <div className="modal-body p-4">
                  <div className="mb-3">
                    <label className="form-label small fw-semibold">Slide Title *</label>
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      value={slideForm.title}
                      onChange={(e) => setSlideForm({ ...slideForm, title: e.target.value })}
                      required
                    />
                  </div>

                  <div className="mb-3">
                    <label className="form-label small fw-semibold">Subtitle</label>
                    <textarea
                      className="form-control form-control-sm"
                      rows={2}
                      value={slideForm.subtitle}
                      onChange={(e) => setSlideForm({ ...slideForm, subtitle: e.target.value })}
                    />
                  </div>

                  <div className="mb-3">
                    <label className="form-label small fw-semibold">Image URL *</label>
                    <input
                      type="url"
                      className="form-control form-control-sm"
                      value={slideForm.imageUrl}
                      onChange={(e) => setSlideForm({ ...slideForm, imageUrl: e.target.value })}
                      required
                    />
                  </div>

                  <div className="row g-2 mb-3">
                    <div className="col-6">
                      <label className="form-label small fw-semibold">CTA Button Text</label>
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        value={slideForm.ctaText}
                        onChange={(e) => setSlideForm({ ...slideForm, ctaText: e.target.value })}
                      />
                    </div>
                    <div className="col-6">
                      <label className="form-label small fw-semibold">CTA Destination Link</label>
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        value={slideForm.ctaLink}
                        onChange={(e) => setSlideForm({ ...slideForm, ctaLink: e.target.value })}
                      />
                    </div>
                  </div>
                </div>

                <div className="modal-footer border-top px-4 py-3">
                  <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setEditingSlide(null)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-navy btn-sm">
                    Save Slide
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
};

export default AdminCMS;
