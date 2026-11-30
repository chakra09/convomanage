const { User, Conference, AuditLog } = require('../models');
const ApiError = require('../utils/ApiError');
const audit = require('../services/audit');
const { notifyUser } = require('../services/notify');

exports.users = async (req, res) => {
  const filter = {};
  if (req.query.q) {
    const rx = new RegExp(String(req.query.q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: rx }, { email: rx }];
  }
  if (req.query.role) filter.role = req.query.role;
  if (req.query.requested) filter.requestedRole = { $ne: null };
  const users = await User.find(filter).sort({ createdAt: -1 }).limit(200);
  res.json({ users: users.map((u) => u.toPublic()) });
};

exports.setBlocked = async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw new ApiError(404, 'User not found');
  if (String(user._id) === String(req.user._id)) throw new ApiError(400, 'You cannot block yourself');
  user.isBlocked = !!req.body.blocked;
  user.tokenVersion = (user.tokenVersion || 0) + 1; // end their sessions
  await user.save();
  await audit(req.user, user.isBlocked ? 'block-user' : 'unblock-user', user.email);
  res.json({ user: user.toPublic() });
};

exports.setRole = async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw new ApiError(404, 'User not found');
  if (!User.ROLES.includes(req.body.role)) throw new ApiError(400, 'Unknown role');
  if (String(user._id) === String(req.user._id) && req.body.role !== 'admin') throw new ApiError(400, 'You cannot remove your own admin role');
  const old = user.role;
  user.role = req.body.role;
  user.requestedRole = null;
  user.tokenVersion = (user.tokenVersion || 0) + 1;
  await user.save();
  await audit(req.user, 'change-role', user.email, `${old} -> ${user.role}`);
  await notifyUser(user, { message: `Your role is now ${user.role}. Please log in again.`, type: 'role' });
  res.json({ user: user.toPublic() });
};

exports.decideRoleRequest = async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user || !user.requestedRole) throw new ApiError(404, 'No pending role request for this user');
  const requested = user.requestedRole;
  const approve = req.body.approve === true || req.body.approve === 'true';
  if (approve) { user.role = requested; user.tokenVersion = (user.tokenVersion || 0) + 1; }
  user.requestedRole = null;
  await user.save();
  await audit(req.user, approve ? 'approve-role' : 'reject-role', user.email, requested);
  await notifyUser(user, {
    message: approve ? `Your request for the ${requested} role was approved. Please log in again.` : `Your request for the ${requested} role was not approved.`, type: 'role',
    email: { subject: `Role request ${approve ? 'approved' : 'declined'}`, body: approve ? `You are now a <b>${requested}</b> on ConvoManage. Log in again to use your new features.` : `Your request for the ${requested} role was not approved.` },
  });
  res.json({ user: user.toPublic() });
};

exports.conferences = async (req, res) => {
  const filter = req.query.status ? { status: req.query.status } : {};
  const items = await Conference.find(filter).sort({ createdAt: -1 }).limit(200).populate('organizers', 'name email');
  res.json({ conferences: items });
};

exports.removeConference = async (req, res) => {
  const conf = await Conference.findById(req.params.id);
  if (!conf) throw new ApiError(404, 'Conference not found');
  conf.status = req.body.restore ? 'draft' : 'removed';
  await conf.save();
  await audit(req.user, req.body.restore ? 'restore-conference' : 'remove-conference', conf.title, String(req.body.reason || ''));
  res.json({ conference: conf });
};

exports.audit = async (req, res) => {
  res.json({ logs: await AuditLog.find().sort({ createdAt: -1 }).limit(200) });
};
