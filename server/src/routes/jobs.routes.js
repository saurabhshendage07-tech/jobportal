const express = require('express');
const router = express.Router();
const jobsController = require('../controllers/jobs.controller');
const { optionalAuth, requireAuth } = require('../middleware/auth');

router.get('/search', optionalAuth, jobsController.getJobs);
router.get('/categories', jobsController.getCategories);
router.get('/stats', jobsController.getPlatformStats);
router.get('/homepage', jobsController.getHomepageContent);
router.get('/:id', optionalAuth, jobsController.getJobById);
router.post('/:id/report', optionalAuth, jobsController.reportJob);

module.exports = router;
