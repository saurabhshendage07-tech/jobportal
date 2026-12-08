const express = require('express');
const router = express.Router();
const employerController = require('../controllers/employer.controller');
const { requireAuth, requireRole } = require('../middleware/auth');

router.use(requireAuth);
router.use(requireRole('EMPLOYER'));

// Dashboard & Profile
router.get('/dashboard', employerController.getDashboardStats);
router.get('/profile', employerController.getProfile);
router.put('/profile', employerController.updateProfile);
router.post('/verify-docs', employerController.submitVerificationDocs);

// Jobs Management
router.get('/jobs', employerController.getMyJobs);
router.post('/jobs', employerController.createJob);
router.post('/jobs/bulk', employerController.createMultipleJobs);
router.put('/jobs/:id', employerController.updateJob);
router.delete('/jobs/:id', employerController.deleteJob);

// Applicant Tracking System
router.get('/applicants', employerController.getApplicants);
router.put('/applicants/:id/stage', employerController.updateApplicantStage);
router.put('/applicants/:id/notes', employerController.updateHiringNotes);
router.post('/applicants/:id/interview', employerController.scheduleInterview);

// Subscriptions & Razorpay
router.get('/plans', employerController.getPricingPlans);
router.post('/orders', employerController.createSubscriptionOrder);
router.post('/verify-payment', employerController.verifySubscriptionPayment);

// Employees & Attendance
router.get('/employees', employerController.getEmployees);
router.post('/employees', employerController.createEmployee);
router.get('/attendance', employerController.getAttendanceRecords);
router.post('/attendance/manual', employerController.recordManualAttendance);
router.get('/biometric-status', employerController.getBiometricStatus);
router.post('/attendance/face', employerController.punchFaceAttendance);
router.post('/attendance/pin', employerController.punchPinAttendance);
router.post('/attendance/correction', employerController.requestAttendanceCorrection);

module.exports = router;
