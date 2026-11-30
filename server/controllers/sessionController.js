const crypto = require('crypto');
const { Session, User, Registration, Attendance, Question, Poll, ChatMessage, Feedback } = require('../models');
const ApiError = require('../utils/ApiError');
const { publicUrl } = require('../middleware/upload');
const { loadConference, assertOrganizer, loadSession, canManageSession } = require('./helpers');
const { validateSessionTimes, canJoinNow, roomName } = require('../utils/schedule');
const { notifyAttendees, notifyUser, clientUrl } = require('../services/notify');
const { sendMail } = require('../services/email');

/** Throws if any of the users already speaks in another session at that time. */
async function assertNoSpeakerClash(userIds, start, end, excludeId) {
  if (!userIds.length) return;
  const clash = await Session.findOne({
    _id: { $ne: excludeId },
    status: 'scheduled',
    speakers: { $elemMatch: { user: { $in: userIds }, status: { $in: ['invited', 'accepted'] } } },
    startTime: { $lt: new Date(end) },
    endTime: { $gt: new Date(start) },
  }).populate('conference', 'title');
  if (clash) throw new ApiError(409, `Speaker is already booked for "${clash.title}" at that time`);
}

const speakerIds = (s) => s.speakers.filter((sp) => sp.user && sp.status !== 'declined').map((sp) => sp.user._id || sp.user);

exports.agenda = async (req, res) => {
  const sessions = await Session.find({ conference: req.params.id }).sort({ startTime: 1 }).populate('speakers.user', 'name organization avatarUrl');
  res.json({ sessions });
};

exports.create = async (req, res) => {
  const conf = await loadConference(req.params.id);
  assertOrganizer(conf, req.user);
  const { title, abstract, type, startTime, endTime, externalMeetingUrl } = req.body;
  const err = validateSessionTimes(startTime, endTime, conf);
  if (err) throw new ApiError(400, err);
  const _id = new Session()._id;
  const session = await Session.create({
    _id, conference: conf._id, title, abstract, type, startTime, endTime, externalMeetingUrl: externalMeetingUrl || '',
    roomName: roomName(_id, crypto.randomBytes(4).toString('hex')),
  });
  res.status(201).json({ session });
};

exports.update = async (req, res) => {
  const session = await loadSession(req.params.id);
  if (!canManageSession(session, req.user)) throw new ApiError(403, 'Access denied');
  const before = { start: session.startTime.getTime(), end: session.endTime.getTime(), url: session.externalMeetingUrl };
  for (const f of ['title', 'abstract', 'type', 'startTime', 'endTime', 'externalMeetingUrl', 'recordingUrl']) {
    if (req.body[f] !== undefined) session[f] = req.body[f];
  }
  const err = validateSessionTimes(session.startTime, session.endTime, session.conference);
  if (err) throw new ApiError(400, err);
  await assertNoSpeakerClash(speakerIds(session), session.startTime, session.endTime, session._id);
  const timeChanged = before.start !== session.startTime.getTime() || before.end !== session.endTime.getTime();
  if (timeChanged) session.remindersSent = { day: false, soon: false };
  await session.save();
  if (session.conference.status === 'published' && (timeChanged || before.url !== session.externalMeetingUrl)) {
    await notifyAttendees(session.conference._id, {
      message: `"${session.title}" was updated: now ${session.startTime.toUTCString()}.`, link: `/conferences/${session.conference._id}`, type: 'update',
      email: { subject: `Session changed: ${session.title}`, body: `The session <b>${session.title}</b> in ${session.conference.title} has changed.<br>New time: ${session.startTime.toUTCString()} – ${session.endTime.toUTCString()}` },
    });
  }
  res.json({ session });
};

exports.remove = async (req, res) => {
  const session = await loadSession(req.params.id);
  if (!canManageSession(session, req.user)) throw new ApiError(403, 'Access denied');
  if (session.conference.status === 'draft') {
    await session.deleteOne();
    return res.json({ message: 'Session deleted' });
  }
  session.status = 'cancelled';
  await session.save();
  await notifyAttendees(session.conference._id, {
    message: `"${session.title}" has been cancelled.`, link: `/conferences/${session.conference._id}`, type: 'update',
    email: { subject: `Session cancelled: ${session.title}`, body: `The session <b>${session.title}</b> in ${session.conference.title} has been cancelled.` },
  });
  res.json({ message: 'Session cancelled', session });
};

exports.inviteSpeaker = async (req, res) => {
  const session = await loadSession(req.params.id);
  if (!canManageSession(session, req.user)) throw new ApiError(403, 'Access denied');
  const email = String(req.body.email || '').toLowerCase().trim();
  if (!email) throw new ApiError(400, 'Email is required');
  if (session.speakers.some((sp) => sp.email === email)) throw new ApiError(409, 'This speaker is already invited');
  const user = await User.findOne({ email });
  if (user) await assertNoSpeakerClash([user._id], session.startTime, session.endTime, session._id);
  session.speakers.push({ user: user ? user._id : undefined, email, status: 'invited' });
  await session.save();
  const link = '/speaker';
  if (user) {
    await notifyUser(user, {
      message: `You are invited to speak at "${session.title}" (${session.conference.title}).`, link, type: 'invitation',
      email: { subject: `Speaker invitation: ${session.title}`, body: `You have been invited to present <b>${session.title}</b> at <b>${session.conference.title}</b> on ${session.startTime.toUTCString()}.`, cta: 'Respond to invitation' },
    });
  } else {
    await sendMail({ to: email, subject: `Speaker invitation: ${session.title}`, body: `You have been invited to present <b>${session.title}</b> at <b>${session.conference.title}</b>. Create a ConvoManage account with this email address to accept.`, cta: { label: 'Create account', url: clientUrl('/register') } });
  }
  await session.populate('speakers.user', 'name email');
  res.json({ session });
};

exports.removeSpeaker = async (req, res) => {
  const session = await loadSession(req.params.id);
  if (!canManageSession(session, req.user)) throw new ApiError(403, 'Access denied');
  session.speakers = session.speakers.filter((sp) => sp.email !== String(req.params.email).toLowerCase());
  await session.save();
  res.json({ session });
};

exports.respondInvitation = async (req, res) => {
  const session = await loadSession(req.params.id);
  const sp = session.speakers.find((x) => x.email === req.user.email || (x.user && String(x.user) === String(req.user._id)));
  if (!sp) throw new ApiError(404, 'No invitation found for you on this session');
  const accept = req.body.accept === true || req.body.accept === 'true';
  if (accept) await assertNoSpeakerClash([req.user._id], session.startTime, session.endTime, session._id);
  sp.user = req.user._id;
  sp.status = accept ? 'accepted' : 'declined';
  if (accept && req.user.role === 'attendee') { req.user.role = 'speaker'; await req.user.save(); }
  await session.save();
  for (const orgId of session.conference.organizers) {
    const org = await User.findById(orgId);
    if (org) await notifyUser(org, { message: `${req.user.name} ${accept ? 'accepted' : 'declined'} the invitation for "${session.title}".`, link: `/organizer/conferences/${session.conference._id}` });
  }
  res.json({ session });
};

exports.mine = async (req, res) => {
  const sessions = await Session.find({ $or: [{ 'speakers.user': req.user._id }, { 'speakers.email': req.user.email }] })
    .sort({ startTime: 1 }).populate('conference', 'title status startDate endDate');
  const ids = sessions.map((s) => s._id);
  const [fb, att] = await Promise.all([
    Feedback.aggregate([{ $match: { session: { $in: ids } } }, { $group: { _id: '$session', avg: { $avg: '$rating' }, count: { $sum: 1 } } }]),
    Attendance.aggregate([{ $match: { session: { $in: ids } } }, { $group: { _id: '$session', users: { $addToSet: '$user' } } }]),
  ]);
  const fbMap = Object.fromEntries(fb.map((f) => [String(f._id), f]));
  const attMap = Object.fromEntries(att.map((a) => [String(a._id), a.users.length]));
  res.json({
    sessions: sessions.filter((s) => s.conference).map((s) => {
      const me = s.speakers.find((x) => x.email === req.user.email || String(x.user) === String(req.user._id));
      return { ...s.toObject(), myStatus: me && me.status, avgRating: fbMap[s._id] ? Number(fbMap[s._id].avg.toFixed(2)) : null, ratingCount: fbMap[s._id] ? fbMap[s._id].count : 0, attendees: attMap[s._id] || 0 };
    }),
  });
};

exports.uploadSlides = async (req, res) => {
  const session = await loadSession(req.params.id);
  if (!canManageSession(session, req.user) && !session.isSpeaker(req.user._id)) throw new ApiError(403, 'Only speakers and organizers can upload slides');
  if (!req.file) throw new ApiError(400, 'Choose a PDF or PowerPoint file');
  session.slides.push({ name: req.file.originalname, url: publicUrl(req.file), uploadedAt: new Date() });
  await session.save();
  res.json({ session });
};

exports.updateDetailsAsSpeaker = async (req, res) => {
  const session = await loadSession(req.params.id);
  if (!session.isSpeaker(req.user._id) && !canManageSession(session, req.user)) throw new ApiError(403, 'Access denied');
  if (req.body.abstract !== undefined) session.abstract = String(req.body.abstract).slice(0, 3000);
  await session.save();
  if (req.body.bio !== undefined) { req.user.bio = String(req.body.bio).slice(0, 600); await req.user.save(); }
  res.json({ session });
};

/** Who may enter a session's live room, and with which role. */
async function accessFor(session, user) {
  if (canManageSession(session, user)) return 'host';
  if (session.isSpeaker(user._id)) return 'host';
  const reg = await Registration.findOne({ user: user._id, conference: session.conference._id, status: 'approved' });
  return reg ? 'attendee' : null;
}
exports.accessFor = accessFor;

exports.join = async (req, res) => {
  const session = await loadSession(req.params.id);
  await session.populate('speakers.user', 'name avatarUrl');
  if (session.status === 'cancelled') throw new ApiError(400, 'This session was cancelled');
  if (session.conference.status !== 'published') throw new ApiError(400, 'This conference is not live');
  const role = await accessFor(session, req.user);
  if (!role) throw new ApiError(403, 'Register for this conference (and wait for approval) to join its sessions');
  if (role === 'attendee' && !canJoinNow(session)) {
    throw new ApiError(403, `This session opens 15 minutes before it starts (${session.startTime.toUTCString()})`);
  }
  if (role === 'attendee') {
    const open = await Attendance.findOne({ user: req.user._id, session: session._id, leftAt: null });
    if (!open) await Attendance.create({ user: req.user._id, session: session._id, conference: session.conference._id, joinedAt: new Date() });
  }
  res.json({
    role,
    session: { _id: session._id, title: session.title, abstract: session.abstract, type: session.type, startTime: session.startTime, endTime: session.endTime, slides: session.slides, speakers: session.speakers.filter((s) => s.status === 'accepted'), recordingUrl: session.recordingUrl, conference: { _id: session.conference._id, title: session.conference.title } },
    meeting: session.externalMeetingUrl ? { type: 'external', url: session.externalMeetingUrl } : { type: 'jitsi', domain: process.env.JITSI_DOMAIN || 'meet.jit.si', room: session.roomName },
  });
};

async function closeAttendance(userId, sessionId) {
  const open = await Attendance.findOne({ user: userId, session: sessionId, leftAt: null });
  if (!open) return null;
  open.leftAt = new Date();
  open.durationMinutes = Math.round((open.leftAt - open.joinedAt) / 60000);
  return open.save();
}
exports.closeAttendance = closeAttendance;

exports.leave = async (req, res) => {
  await closeAttendance(req.user._id, req.params.id);
  res.json({ message: 'Left session' });
};

exports.roomState = async (req, res) => {
  const session = await loadSession(req.params.id);
  const role = await accessFor(session, req.user);
  if (!role) throw new ApiError(403, 'Access denied');
  const qFilter = { session: session._id, ...(role === 'host' ? {} : { isHidden: false }) };
  const [questions, polls, chat] = await Promise.all([
    Question.find(qFilter).sort({ upvotes: -1, createdAt: 1 }).lean(),
    Poll.find({ session: session._id }).sort({ createdAt: -1 }).lean(),
    ChatMessage.find({ session: session._id }).sort({ createdAt: -1 }).limit(100).lean(),
  ]);
  const myVotes = await Poll.find({ session: session._id, voters: req.user._id }).select('_id').lean();
  res.json({
    questions: questions.map((q) => ({ ...q, upvotedByMe: q.upvotedBy.some((u) => String(u) === String(req.user._id)), upvotedBy: undefined })),
    polls: polls.map((p) => ({ ...p, votedByMe: myVotes.some((v) => String(v._id) === String(p._id)) })),
    chat: chat.reverse(),
  });
};

exports.feedback = async (req, res) => {
  const session = await loadSession(req.params.id);
  if (new Date() < session.startTime) throw new ApiError(400, 'You can give feedback once the session has started');
  const attended = await Attendance.exists({ user: req.user._id, session: session._id });
  const reg = await Registration.exists({ user: req.user._id, conference: session.conference._id, status: 'approved' });
  if (!attended && !reg) throw new ApiError(403, 'Only attendees can rate this session');
  const fb = await Feedback.findOneAndUpdate(
    { user: req.user._id, session: session._id },
    { rating: Number(req.body.rating), comment: String(req.body.comment || '').slice(0, 1000), conference: session.conference._id },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
  );
  res.json({ feedback: fb });
};

exports.myFeedback = async (req, res) => {
  const list = await Feedback.find({ user: req.user._id }).select('session rating comment');
  res.json({ feedback: list });
};
