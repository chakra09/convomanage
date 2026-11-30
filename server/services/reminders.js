const cron = require('node-cron');
const { Session, Conference } = require('../models');
const { notifyAttendees } = require('./notify');
const { issueForConference } = require('./certificates');

const MIN = 60 * 1000;

/** Sends 24-hour and 15-minute reminders. Exported for tests and manual runs. */
async function runReminders(now = new Date()) {
  const windows = [
    { key: 'day', from: 24 * 60 * MIN - MIN, to: 24 * 60 * MIN + MIN, label: 'tomorrow' },
    { key: 'soon', from: 0, to: 15 * MIN, label: 'in 15 minutes' },
  ];
  let sent = 0;
  for (const w of windows) {
    const sessions = await Session.find({
      status: 'scheduled',
      [`remindersSent.${w.key}`]: false,
      startTime: { $gt: new Date(now.getTime() + w.from), $lte: new Date(now.getTime() + w.to) },
    }).populate('conference', 'title status');
    for (const s of sessions) {
      if (!s.conference || s.conference.status !== 'published') continue;
      s.remindersSent[w.key] = true;
      await s.save();
      sent += await notifyAttendees(s.conference._id, {
        message: `Reminder: "${s.title}" starts ${w.label}.`, link: `/sessions/${s._id}/live`, type: 'reminder',
        email: { subject: `Reminder: ${s.title} starts ${w.label}`, body: `<b>${s.title}</b> (${s.conference.title}) starts ${w.label}, at ${s.startTime.toUTCString()}.`, cta: 'Join session' },
      });
    }
  }
  return sent;
}

/** Issues certificates for conferences that ended and have none issued yet. */
async function runCertificates(now = new Date()) {
  const ended = await Conference.find({ status: 'published', endDate: { $lt: new Date(now.getTime() - 24 * 60 * MIN) }, certificatesIssuedAt: null });
  for (const c of ended) await issueForConference(c._id);
  return ended.length;
}

function start() {
  cron.schedule('* * * * *', () => runReminders().catch((e) => console.error('Reminder job failed:', e.message)));
  cron.schedule('17 * * * *', () => runCertificates().catch((e) => console.error('Certificate job failed:', e.message)));
  console.log('Scheduled jobs started (reminders every minute, certificates hourly)');
}

module.exports = { start, runReminders, runCertificates };
