const mongoose = require('mongoose');
const { Registration, Session, Attendance, Feedback, Certificate, User } = require('../models');
const { loadConference, assertOrganizer } = require('./helpers');
const toCsv = require('../utils/csv');

exports.conference = async (req, res) => {
  const conf = await loadConference(req.params.id);
  assertOrganizer(conf, req.user);
  const id = conf._id;
  const [byStatus, sessions, attendance, ratings, certs, recent] = await Promise.all([
    Registration.aggregate([{ $match: { conference: id } }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
    Session.find({ conference: id, status: 'scheduled' }).sort({ startTime: 1 }).select('title startTime'),
    Attendance.aggregate([{ $match: { conference: id } }, { $group: { _id: '$session', users: { $addToSet: '$user' }, minutes: { $sum: '$durationMinutes' } } }]),
    Feedback.aggregate([{ $match: { conference: id } }, { $group: { _id: '$session', avg: { $avg: '$rating' }, count: { $sum: 1 } } }]),
    Certificate.countDocuments({ conference: id }),
    Registration.find({ conference: id }).sort({ createdAt: -1 }).limit(7).select('createdAt'),
  ]);
  const counts = Object.fromEntries(byStatus.map((b) => [b._id, b.count]));
  const approved = counts.approved || 0;
  const attMap = Object.fromEntries(attendance.map((a) => [String(a._id), a.users.length]));
  const rMap = Object.fromEntries(ratings.map((r) => [String(r._id), r]));
  const perSession = sessions.map((s) => ({
    _id: s._id, title: s.title, startTime: s.startTime,
    attendees: attMap[s._id] || 0,
    attendanceRate: approved ? Math.round(((attMap[s._id] || 0) / approved) * 100) : 0,
    avgRating: rMap[s._id] ? Number(rMap[s._id].avg.toFixed(2)) : null,
    ratingCount: rMap[s._id] ? rMap[s._id].count : 0,
  }));
  const rated = ratings.reduce((a, r) => a + r.count, 0);
  const avgRating = rated ? Number((ratings.reduce((a, r) => a + r.avg * r.count, 0) / rated).toFixed(2)) : null;
  const avgAttendance = perSession.length ? Math.round(perSession.reduce((a, s) => a + s.attendanceRate, 0) / perSession.length) : 0;
  res.json({
    conference: { _id: conf._id, title: conf.title, capacity: conf.capacity, status: conf.status },
    registrations: { approved, pending: counts.pending || 0, waitlisted: counts.waitlisted || 0, rejected: counts.rejected || 0, cancelled: counts.cancelled || 0 },
    avgAttendance, avgRating, ratingCount: rated, certificates: certs, perSession, recentCount: recent.length,
  });
};

exports.attendanceCsv = async (req, res) => {
  const conf = await loadConference(req.params.id);
  assertOrganizer(conf, req.user);
  const rows = await Attendance.find({ conference: conf._id }).sort({ joinedAt: 1 }).populate('user', 'name email').populate('session', 'title');
  const csv = toCsv(['Name', 'Email', 'Session', 'Joined at', 'Left at', 'Minutes'],
    rows.filter((r) => r.user && r.session).map((r) => [r.user.name, r.user.email, r.session.title, r.joinedAt, r.leftAt, r.durationMinutes]));
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="attendance-${conf._id}.csv"`);
  res.send('﻿' + csv);
};

exports.organizerOverview = async (req, res) => {
  const { Conference } = require('../models');
  const confs = await Conference.find({ organizers: req.user._id, status: { $ne: 'removed' } }).select('_id title status startDate');
  const ids = confs.map((c) => c._id);
  const [regs, pending] = await Promise.all([
    Registration.countDocuments({ conference: { $in: ids }, status: 'approved' }),
    Registration.countDocuments({ conference: { $in: ids }, status: 'pending' }),
  ]);
  res.json({ conferences: confs.length, published: confs.filter((c) => c.status === 'published').length, registrations: regs, pending });
};

exports.platform = async (req, res) => {
  const { Conference } = require('../models');
  const now = new Date();
  const [users, byRole, conferences, published, blocked, active] = await Promise.all([
    User.countDocuments(), User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
    Conference.countDocuments({ status: { $ne: 'removed' } }), Conference.countDocuments({ status: 'published' }),
    User.countDocuments({ isBlocked: true }),
    Session.countDocuments({ status: 'scheduled', startTime: { $lte: now }, endTime: { $gte: now } }),
  ]);
  res.json({ users, roles: Object.fromEntries(byRole.map((r) => [r._id, r.count])), conferences, published, blocked, activeSessions: active, generatedAt: now, db: mongoose.connection.readyState === 1 });
};
