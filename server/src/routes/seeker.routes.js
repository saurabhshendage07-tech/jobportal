const express = require('express');
const router = express.Router();
const seekerController = require('../controllers/seeker.controller');
const { requireAuth, requireRole } = require('../middleware/auth');

router.use(requireAuth);
router.use(requireRole('SEEKER'));

router.get('/profile', seekerController.getProfile);
router.put('/profile', seekerController.updateProfile);

router.post('/education', seekerController.addEducation);
router.delete('/education/:id', seekerController.deleteEducation);

router.post('/experience', seekerController.addExperience);
router.delete('/experience/:id', seekerController.deleteExperience);

router.post('/skills', seekerController.addSkill);
router.delete('/skills/:id', seekerController.deleteSkill);

router.post('/jobs/:id/apply', seekerController.applyJob);
router.get('/applications', seekerController.getMyApplications);
router.post('/applications/:id/withdraw', seekerController.withdrawApplication);

router.post('/jobs/:id/save', seekerController.toggleSaveJob);
router.get('/saved-jobs', seekerController.getSavedJobs);

router.get('/interviews', seekerController.getMyInterviews);

module.exports = router;
