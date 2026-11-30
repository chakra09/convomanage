const { Notification, Registration } = require('../models');
const { sendMail } = require('./email');
const { toUser } = require('../sockets/io');

const clientUrl = (p = '') => `${process.env.CLIENT_URL || 'http://localhost:5173'}${p}`;

/** Creates an in-app notification, pushes it live, and optionally emails it. */
async function notifyUser(user, { message, link = '', type = 'info', email }) {
  const n = await Notification.create({ user: user._id, message, link, type });
  toUser(user._id, 'notification', n);
  if (email && user.email) {
    await sendMail({ to: user.email, subject: email.subject || message, title: email.title, body: email.body || message, cta: link ? { label: email.cta || 'Open ConvoManage', url: clientUrl(link) } : undefined });
  }
  return n;
}

/** Notifies every approved attendee of a conference. */
async function notifyAttendees(conferenceId, payload) {
  const regs = await Registration.find({ conference: conferenceId, status: 'approved' }).populate('user', 'name email');
  for (const r of regs) if (r.user) await notifyUser(r.user, payload);
  return regs.length;
}

module.exports = { notifyUser, notifyAttendees, clientUrl };
