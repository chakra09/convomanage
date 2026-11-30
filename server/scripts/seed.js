/* Fills the database with demo users, a live conference and sample data.
   Run: npm run seed   (WARNING: clears existing ConvoManage data) */
require('dotenv').config();
const crypto = require('crypto');
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const M = require('../models');
const { roomName } = require('../utils/schedule');

const H = 60 * 60 * 1000;
const PASSWORD = 'Password123';

async function user(name, email, role, extra = {}) {
  const u = new M.User({ name, email, role, isVerified: true, ...extra });
  await u.setPassword(PASSWORD);
  return u.save();
}

async function session(conf, title, type, start, minutes, speakers = []) {
  const _id = new mongoose.Types.ObjectId();
  return M.Session.create({
    _id, conference: conf._id, title, type, abstract: `${title}: a ${type} for the ${conf.title} community.`,
    startTime: start, endTime: new Date(start.getTime() + minutes * 60000),
    roomName: roomName(_id, crypto.randomBytes(4).toString('hex')),
    speakers: speakers.map((s) => ({ user: s._id, email: s.email, status: 'accepted' })),
  });
}

async function seed() {
  await connectDB();
  await Promise.all(Object.values(M).map((Model) => Model.deleteMany({})));

  const admin = await user('Platform Admin', 'admin@convomanage.local', 'admin');
  const org = await user('Ananya Rao', 'organizer@convomanage.local', 'organizer', { organization: 'Dept. of CS&SE' });
  const sp1 = await user('Rahul Verma', 'speaker@convomanage.local', 'speaker', { bio: 'Full stack developer and Socket.IO enthusiast.' });
  const sp2 = await user('Priya Nair', 'priya@convomanage.local', 'speaker', { bio: 'Cloud architect.' });
  const att = await user('Chakra Bist', 'attendee@convomanage.local', 'attendee', { organization: 'Andhra University' });
  const others = [];
  for (const [n, e] of [['Meera Joshi', 'meera'], ['Aditya Kumar', 'aditya'], ['Farhan Ali', 'farhan'], ['Divya Menon', 'divya']]) {
    others.push(await user(n, `${e}@convomanage.local`, 'attendee', e === 'farhan' ? { requestedRole: 'organizer' } : {}));
  }

  const now = new Date();
  const today = new Date(now); today.setHours(0, 0, 0, 0);
  const live = await M.Conference.create({
    title: 'Web Dev Summit 2026', category: 'Technology', status: 'published', capacity: 200, organizers: [org._id],
    description: 'A two-day online summit on modern web development: real-time apps, APIs, security, performance and accessibility.',
    startDate: today, endDate: new Date(today.getTime() + 24 * H), customQuestions: ['What do you hope to learn?'],
  });
  const s1 = await session(live, 'Opening Keynote: The Future of the Web', 'keynote', new Date(now.getTime() - 2 * H), 45, [sp2]);
  const s2 = await session(live, 'Building Real-Time Apps with Socket.IO', 'talk', new Date(now.getTime() - 10 * 60000), 90, [sp1]);
  await session(live, 'Workshop: Secure APIs with JWT', 'workshop', new Date(now.getTime() + 3 * H), 90, [sp1]);
  await session(live, 'Panel: Scaling MERN Applications', 'panel', new Date(now.getTime() + 20 * H), 60, [sp2]);

  const upcoming = await M.Conference.create({
    title: 'AI in Healthcare Conclave', category: 'Research', status: 'published', capacity: 3, registrationMode: 'approval', organizers: [org._id],
    description: 'Researchers and clinicians discuss how AI is changing diagnosis, triage and hospital operations.',
    startDate: new Date(today.getTime() + 14 * 24 * H), endDate: new Date(today.getTime() + 14 * 24 * H),
  });
  await session(upcoming, 'AI for Medical Imaging', 'talk', new Date(today.getTime() + 14 * 24 * H + 10 * H), 60, [sp2]);
  await M.Conference.create({
    title: 'Cloud Native India Meetup', category: 'Technology', status: 'draft', capacity: 150, organizers: [org._id],
    description: 'Kubernetes, containers and serverless in practice.', startDate: new Date(today.getTime() + 30 * 24 * H), endDate: new Date(today.getTime() + 30 * 24 * H),
  });

  for (const u of [att, ...others]) await M.Registration.create({ user: u._id, conference: live._id, status: 'approved', answers: [{ question: 'What do you hope to learn?', answer: 'Real-time features' }] });
  await M.Registration.create({ user: others[0]._id, conference: upcoming._id, status: 'pending' });
  for (const u of [att, ...others]) {
    await M.Attendance.create({ user: u._id, session: s1._id, conference: live._id, joinedAt: s1.startTime, leftAt: s1.endTime, durationMinutes: 45 });
    await M.Feedback.create({ user: u._id, session: s1._id, conference: live._id, rating: 4 + (u === att ? 1 : 0), comment: 'Great session' });
  }
  await M.Question.create({ session: s2._id, askedBy: others[0]._id, askedByName: others[0].name, text: 'How do you scale Socket.IO across multiple servers?', upvotes: 3 });
  await M.Question.create({ session: s2._id, askedBy: others[1]._id, askedByName: others[1].name, text: 'Should chat messages be stored in MongoDB or Redis?', upvotes: 1 });
  await M.Poll.create({ session: s2._id, question: 'Which real-time tool have you used?', options: [{ text: 'Socket.IO', votes: 3 }, { text: 'WebSockets', votes: 1 }, { text: 'Firebase', votes: 1 }], createdBy: sp1._id });
  await M.Notification.create({ user: att._id, message: 'Welcome to ConvoManage! "Building Real-Time Apps with Socket.IO" is live now.', link: `/sessions/${s2._id}/live` });

  console.log(`\nSeeded demo data. All accounts use the password: ${PASSWORD}`);
  console.table([admin, org, sp1, att].map((u) => ({ role: u.role, email: u.email })));
  await mongoose.disconnect();
}

module.exports = seed;
if (require.main === module) seed().catch((e) => { console.error(e); process.exit(1); });
