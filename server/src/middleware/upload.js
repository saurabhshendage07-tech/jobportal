const multer = require('multer');
const path = require('path');
const fs = require('fs');

const uploadBaseDir = path.join(__dirname, '../../uploads');
const resumesDir = path.join(uploadBaseDir, 'resumes');
const logosDir = path.join(uploadBaseDir, 'logos');
const mediaDir = path.join(uploadBaseDir, 'media');

[uploadBaseDir, resumesDir, logosDir, mediaDir].forEach((dir) => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

// Storage configurations
const createStorage = (subDir) => {
  return multer.diskStorage({
    destination: (req, file, cb) => {
      cb(null, path.join(uploadBaseDir, subDir));
    },
    filename: (req, file, cb) => {
      const sanitizedName = file.originalname.replace(/[^a-zA-Z0-9.-]/g, '_');
      const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
      const ext = path.extname(sanitizedName);
      const base = path.basename(sanitizedName, ext);
      cb(null, `${base}-${uniqueSuffix}${ext}`);
    },
  });
};

// Resume upload filter (PDF, DOC, DOCX, max 10MB)
const resumeFilter = (req, file, cb) => {
  const allowedExtensions = ['.pdf', '.doc', '.docx'];
  const ext = path.extname(file.originalname).toLowerCase();
  const allowedMimeTypes = [
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ];

  if (allowedExtensions.includes(ext) && allowedMimeTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file format. Only PDF and DOCX documents are accepted for resumes.'), false);
  }
};

// Image upload filter (JPG, PNG, WEBP, max 5MB)
const imageFilter = (req, file, cb) => {
  const allowedExtensions = ['.jpg', '.jpeg', '.png', '.webp'];
  const ext = path.extname(file.originalname).toLowerCase();
  const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/webp'];

  if (allowedExtensions.includes(ext) && allowedMimeTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid image format. Allowed formats: JPG, PNG, WEBP.'), false);
  }
};

// Media / Video upload filter (MP4, WEBM, max 100MB)
const mediaFilter = (req, file, cb) => {
  const allowedExtensions = ['.mp4', '.webm', '.jpg', '.jpeg', '.png', '.webp'];
  const ext = path.extname(file.originalname).toLowerCase();

  if (allowedExtensions.includes(ext)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid media format. Allowed formats: MP4, WEBM, JPG, PNG.'), false);
  }
};

const uploadResume = multer({
  storage: createStorage('resumes'),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: resumeFilter,
});

const uploadLogo = multer({
  storage: createStorage('logos'),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: imageFilter,
});

const uploadMedia = multer({
  storage: createStorage('media'),
  limits: { fileSize: 100 * 1024 * 1024 }, // 100MB
  fileFilter: mediaFilter,
});

module.exports = {
  uploadResume,
  uploadLogo,
  uploadMedia,
  uploadBaseDir,
};
