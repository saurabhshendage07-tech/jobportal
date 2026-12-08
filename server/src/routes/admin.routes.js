const express = require('express');
const router = express.Router();
const adminController = require('../controllers/admin.controller');
const { requireAuth, requireRole } = require('../middleware/auth');

router.use(requireAuth);
router.use(requireRole('ADMIN'));

// Dashboard Overview
router.get('/dashboard', adminController.getDashboardMetrics);

// Users Management
router.get('/users', adminController.getUsers);
router.put('/users/:id/status', adminController.updateUserStatus);

// Employer Verifications
router.get('/employers', adminController.getEmployers);
router.put('/employers/:id/review', adminController.reviewEmployerVerification);

// Jobs Moderation
router.get('/jobs', adminController.getAllJobs);
router.put('/jobs/:id/moderation', adminController.updateJobModeration);

// Categories
router.post('/categories', adminController.createCategory);
router.put('/categories/:id', adminController.updateCategory);
router.delete('/categories/:id', adminController.deleteCategory);

// Pricing Plans
router.get('/plans', adminController.getPlans);
router.put('/plans/:id', adminController.updatePlan);

// Payments & Transactions
router.get('/transactions', adminController.getTransactions);

// Homepage CMS (Promo Video & Carousel)
router.get('/cms', adminController.getCmsContent);
router.put('/cms/video', adminController.updatePromoVideo);
router.put('/cms/carousel/:id', adminController.updateCarouselSlide);

// Reports & Complaints
router.get('/reports', adminController.getJobReports);
router.put('/reports/:id/resolve', adminController.resolveJobReport);

// Attendance Overview
router.get('/attendance', adminController.getAttendanceOverview);

// CSV Export
router.get('/export/:entity', adminController.exportCsv);

module.exports = router;
