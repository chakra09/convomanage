const { Registration, Session } = require('../models');
const ApiError = require('../utils/ApiError');
const { loadConference, assertOrganizer } = require('./helpers');
const { decideRegistrationStatus } = require('../utils/schedule');
const { seatsTaken, promoteWaitlist } = require('../services/registrations');
const { notifyUser } = require('../services/notify');
const toCsv = require('../utils/csv');

const statusText = {
  approved: 'You are registered',
  pending: 'Your registration is waiting for the organizer\'s approval',
  waitlisted: 'The conference is full; you are on the waitlist',
};

exports.register = async (req, res) => {
  const conf = await loadConference(req.params.id);
  if (conf.status !== 'published') throw new ApiError(400, 'Registration is not open for this conference');
  if (new Date(conf.endDate) < new Date(new Date().setHours(0, 0, 0, 0))) throw new ApiError(400, 'This conference has ended');
  if (conf.registrationMode === 'invite' && !conf.invitedEmails.includes(req.user.email) && !conf.isOrganizer(req.user._id)) {
    throw new ApiError(403, 'This conference is invite-only');
  }
  const existing = await Registration.findOne({ user: req.user._id, conference: conf._id });
  if (existing && existing.status !== 'cancelled') throw new ApiError(409, 'You are already registered');

  const answersIn = Array.isArray(req.body.answers) ? req.body.answers : [];
  const answers = conf.customQuestions.map((q, i) => ({ question: q, answer: String((answersIn[i] && (answersIn[i].answer ?? answersIn[i])) || '').slice(0, 500) }));
  const status = decideRegistrationStatus({ mode: conf.registrationMode === 'approval' ? 'approval' : 'open', capacity: conf.capacity, taken: await seatsTaken(conf._id) });

  const reg = existing || new Registration({ user: req.user._id, conference: conf._id });
  reg.status = status;
  reg.answers = answers;
  if (existing) reg.createdAt = new Date();
  await reg.save();

  await notifyUser(req.user, {
    message: `${statusText[status]}: "${conf.title}".`, link: `/conferences/${conf._id}`, type: 'registration',
    email: status === 'approved'
      ? { subject: `Registered: ${conf.title}`, body: `You are registered for <b>${conf.title}</b> (${conf.startDate.toDateString()} – ${conf.endDate.toDateString()}). We will remind you before each session.`, cta: 'View agenda' }
      : { subject: `Registration received: ${conf.title}`, body: `${statusText[status]} for <b>${conf.title}</b>. We will email you when this changes.` },
  });
  res.status(201).json({ registration: reg, message: statusText[status] });
};

exports.mine = async (req, res) => {
  const regs = await Registration.find({ user: req.user._id, status: { $ne: 'cancelled' } })
    .sort({ createdAt: -1 }).populate('conference', 'title startDate endDate status bannerUrl category timeZone');
  const valid = regs.filter((r) => r.conference && r.conference.status !== 'removed');
  const approvedIds = valid.filter((r) => r.status === 'approved').map((r) => r.conference._id);
  const sessions = await Session.find({ conference: { $in: approvedIds }, status: 'scheduled' }).sort({ startTime: 1 }).populate('conference', 'title').populate('speakers.user', 'name');
  res.json({ registrations: valid, sessions });
};

exports.cancel = async (req, res) => {
  const reg = await Registration.findById(req.params.id).populate('conference');
  if (!reg || String(reg.user) !== String(req.user._id)) throw new ApiError(404, 'Registration not found');
  if (new Date() >= new Date(reg.conference.startDate)) throw new ApiError(400, 'You can only cancel before the conference starts');
  reg.status = 'cancelled';
  await reg.save();
  await promoteWaitlist(reg.conference._id);
  res.json({ message: 'Registration cancelled' });
};

exports.listForConference = async (req, res) => {
  const conf = await loadConference(req.params.id);
  assertOrganizer(conf, req.user);
  const filter = { conference: conf._id };
  if (req.query.status) filter.status = req.query.status;
  const regs = await Registration.find(filter).sort({ createdAt: 1 }).populate('user', 'name email organization');
  res.json({ registrations: regs, seatsTaken: await seatsTaken(conf._id), capacity: conf.capacity });
};

exports.decide = async (req, res) => {
  const reg = await Registration.findById(req.params.id).populate('conference').populate('user', 'name email');
  if (!reg) throw new ApiError(404, 'Registration not found');
  assertOrganizer(reg.conference, req.user);
  const status = req.body.status;
  if (!['approved', 'rejected'].includes(status)) throw new ApiError(400, 'Status must be approved or rejected');
  if (status === 'approved' && reg.status === 'waitlisted' && (await seatsTaken(reg.conference._id)) >= reg.conference.capacity) {
    throw new ApiError(400, 'The conference is full. Increase the capacity first.');
  }
  reg.status = status;
  await reg.save();
  if (reg.user) {
    await notifyUser(reg.user, {
      message: status === 'approved' ? `Your registration for "${reg.conference.title}" was approved.` : `Your registration for "${reg.conference.title}" was not approved.`,
      link: `/conferences/${reg.conference._id}`, type: 'registration',
      email: { subject: `Registration ${status}: ${reg.conference.title}`, body: status === 'approved' ? `Good news! You are registered for <b>${reg.conference.title}</b>.` : `Sorry, your registration for <b>${reg.conference.title}</b> was not approved.` },
    });
  }
  if (status === 'rejected') await promoteWaitlist(reg.conference._id);
  res.json({ registration: reg });
};

exports.exportCsv = async (req, res) => {
  const conf = await loadConference(req.params.id);
  assertOrganizer(conf, req.user);
  const regs = await Registration.find({ conference: conf._id }).sort({ createdAt: 1 }).populate('user', 'name email organization');
  const qs = conf.customQuestions;
  const csv = toCsv(
    ['Name', 'Email', 'Organization', 'Status', 'Registered at', ...qs],
    regs.filter((r) => r.user).map((r) => [r.user.name, r.user.email, r.user.organization, r.status, r.createdAt, ...qs.map((q) => (r.answers.find((a) => a.question === q) || {}).answer || '')])
  );
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="registrations-${conf._id}.csv"`);
  res.send('﻿' + csv);
};
