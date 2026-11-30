const { User, Registration, Notification, Feedback, Attendance, Certificate } = require('../models');
const ApiError = require('../utils/ApiError');
const { publicUrl } = require('../middleware/upload');

exports.updateMe = async (req, res) => {
  const allowed = ['name', 'bio', 'organization', 'timeZone'];
  for (const k of allowed) if (req.body[k] !== undefined) req.user[k] = req.body[k];
  if (req.file) req.user.avatarUrl = publicUrl(req.file);
  await req.user.save();
  res.json({ user: req.user.toPublic() });
};

exports.changePassword = async (req, res) => {
  const user = await User.findById(req.user._id).select('+passwordHash');
  if (!(await user.checkPassword(req.body.currentPassword))) throw new ApiError(400, 'Current password is incorrect');
  await user.setPassword(req.body.newPassword);
  await user.save();
  res.json({ message: 'Password changed' });
};

exports.requestRole = async (req, res) => {
  const role = req.body.role;
  if (!['organizer', 'speaker'].includes(role)) throw new ApiError(400, 'You can request the organizer or speaker role');
  if (req.user.role === role || req.user.role === 'admin') throw new ApiError(400, 'You already have this role');
  req.user.requestedRole = role;
  await req.user.save();
  res.json({ user: req.user.toPublic(), message: 'Request sent to the administrator' });
};

exports.toggleBookmark = async (req, res) => {
  const id = req.params.sessionId;
  const has = req.user.bookmarkedSessions.some((s) => String(s) === id);
  req.user.bookmarkedSessions = has ? req.user.bookmarkedSessions.filter((s) => String(s) !== id) : [...req.user.bookmarkedSessions, id];
  await req.user.save();
  res.json({ bookmarked: !has, bookmarkedSessions: req.user.bookmarkedSessions });
};

// Deletes the account and personal data (NFR-09).
exports.deleteMe = async (req, res) => {
  const id = req.user._id;
  await Promise.all([
    Registration.deleteMany({ user: id }), Notification.deleteMany({ user: id }),
    Feedback.deleteMany({ user: id }), Attendance.deleteMany({ user: id }), Certificate.deleteMany({ user: id }),
  ]);
  await User.deleteOne({ _id: id });
  res.clearCookie('refreshToken', { path: '/api/v1/auth' });
  res.json({ message: 'Your account and personal data were deleted' });
};
