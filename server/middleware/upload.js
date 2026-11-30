const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const ApiError = require('../utils/ApiError');

const UPLOAD_DIR = path.join(__dirname, '..', 'uploads');

const storage = multer.diskStorage({
  destination: UPLOAD_DIR,
  filename: (req, file, cb) => cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${path.extname(file.originalname).toLowerCase()}`),
});

const filter = (allowed) => (req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  if (allowed.includes(ext)) return cb(null, true);
  cb(new ApiError(400, `Only ${allowed.join(', ')} files are allowed`));
};

exports.image = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 }, fileFilter: filter(['.png', '.jpg', '.jpeg', '.webp']) });
exports.slides = multer({ storage, limits: { fileSize: 20 * 1024 * 1024 }, fileFilter: filter(['.pdf', '.ppt', '.pptx']) });
exports.publicUrl = (file) => `/uploads/${file.filename}`;
exports.UPLOAD_DIR = UPLOAD_DIR;
