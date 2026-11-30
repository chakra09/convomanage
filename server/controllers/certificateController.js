const { Certificate } = require('../models');
const ApiError = require('../utils/ApiError');
const { loadConference, assertOrganizer } = require('./helpers');
const { issueForConference, renderPdf } = require('../services/certificates');

exports.generate = async (req, res) => {
  const conf = await loadConference(req.params.id);
  assertOrganizer(conf, req.user);
  const result = await issueForConference(conf._id);
  res.json({ ...result, message: `${result.issued} new certificate(s) issued; ${result.eligible} attendee(s) eligible` });
};

exports.mine = async (req, res) => {
  res.json({ certificates: await Certificate.find({ user: req.user._id }).sort({ issuedAt: -1 }) });
};

exports.verify = async (req, res) => {
  const cert = await Certificate.findOne({ certificateNo: req.params.no });
  if (!cert) throw new ApiError(404, 'No certificate with this number');
  res.json({ certificate: { certificateNo: cert.certificateNo, userName: cert.userName, conferenceTitle: cert.conferenceTitle, sessionsAttended: cert.sessionsAttended, totalSessions: cert.totalSessions, issuedAt: cert.issuedAt } });
};

exports.download = async (req, res) => {
  const cert = await Certificate.findOne({ certificateNo: req.params.no });
  if (!cert) throw new ApiError(404, 'No certificate with this number');
  if (String(cert.user) !== String(req.user._id) && req.user.role !== 'admin') {
    const conf = await loadConference(cert.conference);
    assertOrganizer(conf, req.user);
  }
  await renderPdf(cert, res);
};
