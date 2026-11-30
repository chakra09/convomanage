const express = require('express');
const rateLimit = require('express-rate-limit');
const { body, param } = require('express-validator');
const h = require('../utils/asyncHandler');
const validate = require('../middleware/validate');
const { protect, optionalAuth, authorize } = require('../middleware/auth');
const upload = require('../middleware/upload');

const auth = require('../controllers/authController');
const users = require('../controllers/userController');
const conf = require('../controllers/conferenceController');
const sess = require('../controllers/sessionController');
const reg = require('../controllers/registrationController');
const cert = require('../controllers/certificateController');
const rep = require('../controllers/reportController');
const notif = require('../controllers/notificationController');
const admin = require('../controllers/adminController');

const r = express.Router();
const ORG = ['organizer', 'admin'];
const loginLimiter = rateLimit({ windowMs: 60 * 1000, max: 5, standardHeaders: true, legacyHeaders: false, message: { message: 'Too many login attempts. Try again in a minute.' } });
const id = (name = 'id') => param(name).isMongoId().withMessage('Invalid id');
const password = (field) => body(field).isLength({ min: 8 }).withMessage('Password must be at least 8 characters').matches(/\d/).withMessage('Password must contain a number');

// ---- Auth ----
r.post('/auth/register', validate([
  body('name').trim().isLength({ min: 2, max: 80 }).withMessage('Name must be 2–80 characters'),
  body('email').isEmail().withMessage('Enter a valid email').normalizeEmail({ gmail_remove_dots: false }),
  password('password'),
]), h(auth.register));
r.post('/auth/login', loginLimiter, validate([body('email').isEmail().withMessage('Enter a valid email'), body('password').notEmpty().withMessage('Password is required')]), h(auth.login));
r.post('/auth/refresh', h(auth.refresh));
r.post('/auth/logout', h(auth.logout));
r.get('/auth/me', protect, h(auth.me));
r.get('/auth/verify-email/:token', h(auth.verifyEmail));
r.post('/auth/forgot-password', validate([body('email').isEmail().withMessage('Enter a valid email')]), h(auth.forgotPassword));
r.post('/auth/reset-password/:token', validate([password('password')]), h(auth.resetPassword));

// ---- Profile ----
r.patch('/users/me', protect, upload.image.single('avatar'), h(users.updateMe));
r.post('/users/me/password', protect, validate([body('currentPassword').notEmpty(), password('newPassword')]), h(users.changePassword));
r.post('/users/me/role-request', protect, h(users.requestRole));
r.post('/users/me/bookmarks/:sessionId', protect, validate([id('sessionId')]), h(users.toggleBookmark));
r.delete('/users/me', protect, h(users.deleteMe));

// ---- Conferences ----
const confRules = [
  body('title').optional().trim().isLength({ min: 3, max: 140 }).withMessage('Title must be 3–140 characters'),
  body('capacity').optional().isInt({ min: 1, max: 100000 }).withMessage('Capacity must be a positive number'),
  body('startDate').optional().isISO8601().withMessage('Invalid start date'),
  body('endDate').optional().isISO8601().withMessage('Invalid end date'),
  body('registrationMode').optional().isIn(['open', 'approval', 'invite']).withMessage('Invalid registration mode'),
  body('certificateThreshold').optional().isFloat({ min: 0, max: 1 }).withMessage('Threshold must be between 0 and 1'),
];
r.get('/conferences', optionalAuth, h(conf.list));
r.get('/conferences/categories', h(conf.categories));
r.get('/conferences/:id', validate([id()]), optionalAuth, h(conf.get));
r.post('/conferences', protect, authorize(...ORG), upload.image.single('banner'), validate([
  body('title').trim().isLength({ min: 3, max: 140 }).withMessage('Title must be 3–140 characters'),
  body('description').trim().isLength({ min: 10 }).withMessage('Description must be at least 10 characters'),
  body('startDate').isISO8601().withMessage('Start date is required'),
  body('endDate').isISO8601().withMessage('End date is required'),
  body('capacity').isInt({ min: 1 }).withMessage('Capacity must be a positive number'),
  ...confRules,
]), h(conf.create));
r.patch('/conferences/:id', protect, authorize(...ORG), upload.image.single('banner'), validate([id(), ...confRules]), h(conf.update));
r.delete('/conferences/:id', protect, authorize(...ORG), validate([id()]), h(conf.remove));
r.patch('/conferences/:id/publish', protect, authorize(...ORG), validate([id()]), h(conf.publish));
r.patch('/conferences/:id/cancel', protect, authorize(...ORG), validate([id()]), h(conf.cancel));
r.patch('/conferences/:id/archive', protect, authorize(...ORG), validate([id()]), h(conf.archive));
r.post('/conferences/:id/co-organizers', protect, authorize(...ORG), validate([id(), body('email').isEmail()]), h(conf.addCoOrganizer));
r.post('/conferences/:id/announcements', protect, authorize(...ORG), validate([id(), body('message').trim().isLength({ min: 1, max: 2000 })]), h(conf.announce));

// ---- Sessions / agenda ----
const sessRules = [
  body('title').optional().trim().isLength({ min: 3, max: 160 }).withMessage('Title must be 3–160 characters'),
  body('type').optional().isIn(['talk', 'panel', 'workshop', 'keynote']).withMessage('Invalid session type'),
  body('startTime').optional().isISO8601().withMessage('Invalid start time'),
  body('endTime').optional().isISO8601().withMessage('Invalid end time'),
  body('externalMeetingUrl').optional({ checkFalsy: true }).isURL({ protocols: ['https'], require_protocol: true }).withMessage('Meeting link must be an https URL'),
  body('recordingUrl').optional({ checkFalsy: true }).isURL({ protocols: ['https'], require_protocol: true }).withMessage('Recording link must be an https URL'),
];
r.get('/conferences/:id/sessions', validate([id()]), h(sess.agenda));
r.post('/conferences/:id/sessions', protect, authorize(...ORG), validate([id(), body('title').trim().isLength({ min: 3 }).withMessage('Title is required'), body('startTime').isISO8601().withMessage('Start time is required'), body('endTime').isISO8601().withMessage('End time is required'), ...sessRules]), h(sess.create));
r.get('/sessions/mine', protect, h(sess.mine));
r.get('/sessions/feedback/mine', protect, h(sess.myFeedback));
r.patch('/sessions/:id', protect, authorize(...ORG), validate([id(), ...sessRules]), h(sess.update));
r.delete('/sessions/:id', protect, authorize(...ORG), validate([id()]), h(sess.remove));
r.post('/sessions/:id/speakers', protect, authorize(...ORG), validate([id(), body('email').isEmail().withMessage('Enter a valid email')]), h(sess.inviteSpeaker));
r.delete('/sessions/:id/speakers/:email', protect, authorize(...ORG), validate([id()]), h(sess.removeSpeaker));
r.post('/sessions/:id/invitation', protect, validate([id(), body('accept').isBoolean().withMessage('accept must be true or false')]), h(sess.respondInvitation));
r.patch('/sessions/:id/details', protect, validate([id()]), h(sess.updateDetailsAsSpeaker));
r.post('/sessions/:id/slides', protect, upload.slides.single('file'), validate([id()]), h(sess.uploadSlides));
r.get('/sessions/:id/join', protect, validate([id()]), h(sess.join));
r.post('/sessions/:id/leave', protect, validate([id()]), h(sess.leave));
r.get('/sessions/:id/room', protect, validate([id()]), h(sess.roomState));
r.post('/sessions/:id/feedback', protect, validate([id(), body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be 1 to 5')]), h(sess.feedback));

// ---- Registrations ----
r.post('/conferences/:id/register', protect, validate([id()]), h(reg.register));
r.get('/registrations/mine', protect, h(reg.mine));
r.delete('/registrations/:id', protect, validate([id()]), h(reg.cancel));
r.get('/conferences/:id/registrations', protect, authorize(...ORG), validate([id()]), h(reg.listForConference));
r.get('/conferences/:id/registrations/export', protect, authorize(...ORG), validate([id()]), h(reg.exportCsv));
r.patch('/registrations/:id', protect, authorize(...ORG), validate([id()]), h(reg.decide));

// ---- Certificates ----
r.post('/conferences/:id/certificates', protect, authorize(...ORG), validate([id()]), h(cert.generate));
r.get('/certificates/mine', protect, h(cert.mine));
r.get('/certificates/:no/verify', h(cert.verify));
r.get('/certificates/:no/pdf', protect, h(cert.download));

// ---- Reports ----
r.get('/reports/organizer', protect, authorize(...ORG), h(rep.organizerOverview));
r.get('/reports/conferences/:id', protect, authorize(...ORG), validate([id()]), h(rep.conference));
r.get('/reports/conferences/:id/attendance.csv', protect, authorize(...ORG), validate([id()]), h(rep.attendanceCsv));

// ---- Notifications ----
r.get('/notifications', protect, h(notif.list));
r.patch('/notifications/read-all', protect, h(notif.markAllRead));
r.patch('/notifications/:id/read', protect, validate([id()]), h(notif.markRead));

// ---- Admin ----
r.get('/admin/stats', protect, authorize('admin'), h(rep.platform));
r.get('/admin/users', protect, authorize('admin'), h(admin.users));
r.patch('/admin/users/:id/block', protect, authorize('admin'), validate([id()]), h(admin.setBlocked));
r.patch('/admin/users/:id/role', protect, authorize('admin'), validate([id()]), h(admin.setRole));
r.patch('/admin/users/:id/role-request', protect, authorize('admin'), validate([id()]), h(admin.decideRoleRequest));
r.get('/admin/conferences', protect, authorize('admin'), h(admin.conferences));
r.patch('/admin/conferences/:id/remove', protect, authorize('admin'), validate([id()]), h(admin.removeConference));
r.get('/admin/audit', protect, authorize('admin'), h(admin.audit));

module.exports = r;
