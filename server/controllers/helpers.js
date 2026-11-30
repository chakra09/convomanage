const { Conference, Session } = require('../models');
const ApiError = require('../utils/ApiError');

exports.loadConference = async (id) => {
  const conf = await Conference.findById(id);
  if (!conf || conf.status === 'removed') throw new ApiError(404, 'Conference not found');
  return conf;
};

exports.assertOrganizer = (conf, user) => {
  if (user.role === 'admin' || conf.isOrganizer(user._id)) return;
  throw new ApiError(403, 'Only this conference\'s organizers can do this');
};

exports.loadSession = async (id) => {
  const s = await Session.findById(id).populate('conference');
  if (!s || !s.conference || s.conference.status === 'removed') throw new ApiError(404, 'Session not found');
  return s;
};

exports.canManageSession = (session, user) =>
  user.role === 'admin' || session.conference.isOrganizer(user._id);
