const express = require('express');
const router = express.Router();
const { uploadResume, uploadLogo, uploadMedia } = require('../middleware/upload');
const { requireAuth } = require('../middleware/auth');
const prisma = require('../prisma/client');

router.post('/resume', requireAuth, uploadResume.single('resume'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No file uploaded.' });
    }

    const relativePath = `/uploads/resumes/${req.file.filename}`;

    // If seeker, update profile immediately
    if (req.user.role === 'SEEKER') {
      const seeker = await prisma.seekerProfile.findUnique({ where: { userId: req.user.id } });
      if (seeker) {
        await prisma.seekerProfile.update({
          where: { id: seeker.id },
          data: {
            resumeUrl: relativePath,
            resumeFileName: req.file.originalname,
            profileCompletion: { increment: seeker.resumeUrl ? 0 : 20 },
          },
        });
      }
    }

    res.json({
      success: true,
      message: 'Resume uploaded successfully!',
      fileUrl: relativePath,
      fileName: req.file.originalname,
    });
  } catch (error) {
    console.error('Resume upload error:', error);
    res.status(500).json({ success: false, message: 'Resume upload failed.', error: error.message });
  }
});

router.post('/logo', requireAuth, uploadLogo.single('logo'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No logo file uploaded.' });
    }

    const relativePath = `/uploads/logos/${req.file.filename}`;

    if (req.user.role === 'EMPLOYER') {
      const employer = await prisma.employerProfile.findUnique({ where: { userId: req.user.id } });
      if (employer) {
        await prisma.employerProfile.update({
          where: { id: employer.id },
          data: { logo: relativePath },
        });
      }
    }

    res.json({
      success: true,
      message: 'Company logo uploaded successfully!',
      fileUrl: relativePath,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Logo upload failed.', error: error.message });
  }
});

router.post('/media', requireAuth, uploadMedia.single('media'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No media file uploaded.' });
    }

    const relativePath = `/uploads/media/${req.file.filename}`;
    res.json({
      success: true,
      message: 'Media asset uploaded successfully!',
      fileUrl: relativePath,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Media upload failed.', error: error.message });
  }
});

module.exports = router;
