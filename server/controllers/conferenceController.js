const { Conference, Session, Registration, User } = require('../models');
const ApiError = require('../utils/ApiError');
const { publicUrl } = require('../middleware/upload');
const { loadConference, assertOrganizer } = require('./helpers');
const { seatsTaken } = require('../services/registrations');
const { notifyAttendees, notifyUser } = require('../services/notify');

const FIELDS = ['title', 'description', 'category', 'startDate', 'endDate', 'timeZone', 'capacity', 'registrationMode', 'certificateThreshold'];

const parseList = (v) => {
  if (v === undefined) return undefined;
  if (Array.isArray(v)) return v.map(String).map((s) => s.trim()).filter(Boolean);
  try { const a = JSON.parse(v); if (Array.isArray(a)) return a.map(String).map((s) => s.trim()).filter(Boolean); } catch { /* not JSON */ }
  return String(v).split(/[\n,]/).map((s) => s.trim()).filter(Boolean);
};

function apply(conf, body, file) {
  for (const f of FIELDS) if (body[f] !== undefined && body[f] !== '') conf[f] = body[f];
  const qs = parseList(body.customQuestions); if (qs) conf.customQuestions = qs.slice(0, 10);
  const inv = parseList(body.invitedEmails); if (inv) conf.invitedEmails = inv.map((e) => e.toLowerCase());
  if (file) conf.bannerUrl = publicUrl(file);
}

// GET /conferences  ?q=&category=&from=&to=&mine=1&page=
exports.list = async (req, res) => {
  const { q, category, from, to, mine } = req.query;
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Number(req.query.limit) || 12);
  const filter = {};
  if (mine && req.user) {
    filter.organizers = req.user._id;
    filter.status = { $ne: 'removed' };
  } else {
    filter.status = 'published';
    filter.endDate = { $gte: new Date(new Date().setHours(0, 0, 0, 0)) };
    if (req.query.past) filter.endDate = { $lt: new Date() };
  }
  if (category) filter.category = category;
  if (from) filter.startDate = { ...(filter.startDate || {}), $gte: new Date(from) };
  if (to) filter.startDate = { ...(filter.startDate || {}), $lte: new Date(to) };
  if (q) {
    const rx = new RegExp(String(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ title: rx }, { description: rx }, { category: rx }];
  }
  const [items, total] = await Promise.all([
    Conference.find(filter).sort({ startDate: mine ? -1 : 1 }).skip((page - 1) * limit).limit(limit).populate('organizers', 'name organization').lean(),
    Conference.countDocuments(filter),
  ]);
  const withSeats = await Promise.all(items.map(async (c) => ({ ...c, seatsTaken: await seatsTaken(c._id) })));
  res.json({ items: withSeats, total, page, pages: Math.ceil(total / limit) });
};

exports.categories = async (req, res) => {
  res.json({ categories: (await Conference.distinct('category', { status: 'published' })).sort() });
};

exports.get = async (req, res) => {
  const conf = await Conference.findById(req.params.id).populate('organizers', 'name organization avatarUrl');
  if (!conf || conf.status === 'removed') throw new ApiError(404, 'Conference not found');
  const isOrg = req.user && (req.user.role === 'admin' || conf.isOrganizer(req.user._id));
  if (conf.status === 'draft' && !isOrg) throw new ApiError(404, 'Conference not found');
  const sessions = await Session.find({ conference: conf._id }).sort({ startTime: 1 }).populate('speakers.user', 'name bio organization avatarUrl');
  const visibleSessions = sessions.map((s) => {
    const o = s.toObject();
    if (!isOrg) o.speakers = o.speakers.filter((sp) => sp.status === 'accepted').map((sp) => ({ user: sp.user, status: sp.status }));
    delete o.roomName; delete o.remindersSent;
    return o;
  });
  let myRegistration = null;
  if (req.user) myRegistration = await Registration.findOne({ user: req.user._id, conference: conf._id });
  const out = conf.toObject();
  if (!isOrg) delete out.invitedEmails;
  res.json({ conference: { ...out, seatsTaken: await seatsTaken(conf._id) }, sessions: visibleSessions, myRegistration, isOrganizer: !!isOrg });
};

exports.create = async (req, res) => {
  const conf = new Conference({ organizers: [req.user._id] });
  apply(conf, req.body, req.file);
  await conf.save();
  res.status(201).json({ conference: conf });
};

exports.update = async (req, res) => {
  const conf = await loadConference(req.params.id);
  assertOrganizer(conf, req.user);
  if (['cancelled', 'archived'].includes(conf.status)) throw new ApiError(400, `A ${conf.status} conference cannot be edited`);
  const oldCap = conf.capacity;
  apply(conf, req.body, req.file);
  await conf.save();
  if (conf.capacity > oldCap) await require('../services/registrations').promoteWaitlist(conf._id);
  res.json({ conference: conf });
};

exports.remove = async (req, res) => {
  const conf = await loadConference(req.params.id);
  assertOrganizer(conf, req.user);
  if (conf.status !== 'draft') throw new ApiError(400, 'Only draft conferences can be deleted. Cancel or archive it instead.');
  await Session.deleteMany({ conference: conf._id });
  await conf.deleteOne();
  res.json({ message: 'Conference deleted' });
};

exports.publish = async (req, res) => {
  const conf = await loadConference(req.params.id);
  assertOrganizer(conf, req.user);
  if (conf.status !== 'draft') throw new ApiError(400, 'Only drafts can be published');
  conf.status = 'published';
  await conf.save();
  res.json({ conference: conf });
};

exports.cancel = async (req, res) => {
  const conf = await loadConference(req.params.id);
  assertOrganizer(conf, req.user);
  if (conf.status !== 'published') throw new ApiError(400, 'Only published conferences can be cancelled');
  conf.status = 'cancelled';
  await conf.save();
  await notifyAttendees(conf._id, {
    message: `"${conf.title}" has been cancelled.`, link: `/conferences/${conf._id}`, type: 'update',
    email: { subject: `Cancelled: ${conf.title}`, body: `We are sorry to tell you that <b>${conf.title}</b> has been cancelled by the organizers.${req.body.reason ? `<br><br>Reason: ${String(req.body.reason).slice(0, 500)}` : ''}` },
  });
  res.json({ conference: conf });
};

exports.archive = async (req, res) => {
  const conf = await loadConference(req.params.id);
  assertOrganizer(conf, req.user);
  conf.status = 'archived';
  await conf.save();
  res.json({ conference: conf });
};

exports.addCoOrganizer = async (req, res) => {
  const conf = await loadConference(req.params.id);
  assertOrganizer(conf, req.user);
  const user = await User.findOne({ email: String(req.body.email || '').toLowerCase() });
  if (!user) throw new ApiError(404, 'No user with this email. Ask them to sign up first.');
  if (!['organizer', 'admin'].includes(user.role)) throw new ApiError(400, 'This user does not have the organizer role');
  if (!conf.isOrganizer(user._id)) conf.organizers.push(user._id);
  await conf.save();
  await notifyUser(user, { message: `You were added as a co-organizer of "${conf.title}".`, link: `/organizer/conferences/${conf._id}` });
  res.json({ conference: await conf.populate('organizers', 'name email') });
};

exports.announce = async (req, res) => {
  const conf = await loadConference(req.params.id);
  assertOrganizer(conf, req.user);
  const msg = String(req.body.message || '').trim();
  if (!msg) throw new ApiError(400, 'Message is required');
  const count = await notifyAttendees(conf._id, {
    message: `${conf.title}: ${msg.slice(0, 200)}`, link: `/conferences/${conf._id}`, type: 'announcement',
    email: { subject: `Announcement: ${conf.title}`, body: msg.replace(/</g, '&lt;').replace(/\n/g, '<br>') },
  });
  res.json({ message: `Announcement sent to ${count} attendees`, count });
};
