const { User, Session, Question, Poll, ChatMessage } = require('../models');
const { verifyAccess } = require('../utils/tokens');
const { accessFor, closeAttendance } = require('../controllers/sessionController');

const clean = (s, max) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, max);

module.exports = (io) => {
  io.use(async (socket, next) => {
    try {
      const payload = verifyAccess(socket.handshake.auth && socket.handshake.auth.token);
      const user = await User.findById(payload.id);
      if (!user || user.isBlocked) return next(new Error('Unauthorized'));
      socket.user = user;
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    const user = socket.user;
    socket.join(`user:${user._id}`);
    socket.data.rooms = {}; // sessionId -> role

    const roleIn = (sessionId) => socket.data.rooms[sessionId];
    const reply = (ack, data) => typeof ack === 'function' && ack(data);

    socket.on('session:join', async (sessionId, ack) => {
      try {
        const session = await Session.findById(sessionId).populate('conference');
        if (!session || !session.conference) return reply(ack, { error: 'Session not found' });
        const role = await accessFor(session, user);
        if (!role) return reply(ack, { error: 'Access denied' });
        socket.data.rooms[sessionId] = role;
        socket.join(`session:${sessionId}`);
        const count = (await io.in(`session:${sessionId}`).fetchSockets()).length;
        io.to(`session:${sessionId}`).emit('presence', { count });
        reply(ack, { ok: true, role });
      } catch (e) { reply(ack, { error: 'Could not join' }); }
    });

    socket.on('session:leave', async (sessionId) => {
      socket.leave(`session:${sessionId}`);
      delete socket.data.rooms[sessionId];
      await closeAttendance(user._id, sessionId).catch(() => {});
      const count = (await io.in(`session:${sessionId}`).fetchSockets()).length;
      io.to(`session:${sessionId}`).emit('presence', { count });
    });

    socket.on('chat:send', async ({ sessionId, text }, ack) => {
      if (!roleIn(sessionId)) return reply(ack, { error: 'Join the session first' });
      const t = clean(text, 1000);
      if (!t) return reply(ack, { error: 'Message is empty' });
      const msg = await ChatMessage.create({ session: sessionId, user: user._id, userName: user.name, text: t });
      io.to(`session:${sessionId}`).emit('chat:new', msg);
      reply(ack, { ok: true });
    });

    socket.on('question:ask', async ({ sessionId, text }, ack) => {
      if (!roleIn(sessionId)) return reply(ack, { error: 'Join the session first' });
      const t = clean(text, 500);
      if (t.length < 3) return reply(ack, { error: 'Question is too short' });
      const q = await Question.create({ session: sessionId, askedBy: user._id, askedByName: user.name, text: t });
      io.to(`session:${sessionId}`).emit('question:new', { ...q.toObject(), upvotedBy: undefined });
      reply(ack, { ok: true });
    });

    socket.on('question:upvote', async ({ sessionId, questionId }, ack) => {
      if (!roleIn(sessionId)) return reply(ack, { error: 'Join the session first' });
      const q = await Question.findOneAndUpdate(
        { _id: questionId, session: sessionId, upvotedBy: { $ne: user._id } },
        { $inc: { upvotes: 1 }, $push: { upvotedBy: user._id } },
        { new: true }
      );
      if (!q) return reply(ack, { error: 'Already upvoted' });
      io.to(`session:${sessionId}`).emit('question:update', { _id: q._id, upvotes: q.upvotes, isAnswered: q.isAnswered, isHidden: q.isHidden });
      reply(ack, { ok: true });
    });

    socket.on('question:moderate', async ({ sessionId, questionId, isAnswered, isHidden }, ack) => {
      if (roleIn(sessionId) !== 'host') return reply(ack, { error: 'Only speakers and organizers can do this' });
      const update = {};
      if (typeof isAnswered === 'boolean') update.isAnswered = isAnswered;
      if (typeof isHidden === 'boolean') update.isHidden = isHidden;
      const q = await Question.findOneAndUpdate({ _id: questionId, session: sessionId }, update, { new: true });
      if (!q) return reply(ack, { error: 'Question not found' });
      io.to(`session:${sessionId}`).emit('question:update', { _id: q._id, upvotes: q.upvotes, isAnswered: q.isAnswered, isHidden: q.isHidden });
      reply(ack, { ok: true });
    });

    socket.on('poll:create', async ({ sessionId, question, options }, ack) => {
      if (roleIn(sessionId) !== 'host') return reply(ack, { error: 'Only speakers and organizers can create polls' });
      const opts = (Array.isArray(options) ? options : []).map((o) => clean(o, 120)).filter(Boolean).slice(0, 6);
      if (!clean(question, 300) || opts.length < 2) return reply(ack, { error: 'A poll needs a question and at least 2 options' });
      const poll = await Poll.create({ session: sessionId, question: clean(question, 300), options: opts.map((text) => ({ text })), createdBy: user._id });
      io.to(`session:${sessionId}`).emit('poll:new', poll);
      reply(ack, { ok: true });
    });

    socket.on('poll:vote', async ({ sessionId, pollId, optionIndex }, ack) => {
      if (!roleIn(sessionId)) return reply(ack, { error: 'Join the session first' });
      const i = Number(optionIndex);
      const poll = await Poll.findOneAndUpdate(
        { _id: pollId, session: sessionId, isOpen: true, voters: { $ne: user._id }, [`options.${i}`]: { $exists: true } },
        { $inc: { [`options.${i}.votes`]: 1 }, $push: { voters: user._id } },
        { new: true }
      );
      if (!poll) return reply(ack, { error: 'You already voted or the poll is closed' });
      io.to(`session:${sessionId}`).emit('poll:update', poll);
      reply(ack, { ok: true });
    });

    socket.on('poll:close', async ({ sessionId, pollId }, ack) => {
      if (roleIn(sessionId) !== 'host') return reply(ack, { error: 'Only speakers and organizers can close polls' });
      const poll = await Poll.findOneAndUpdate({ _id: pollId, session: sessionId }, { isOpen: false }, { new: true });
      if (poll) io.to(`session:${sessionId}`).emit('poll:update', poll);
      reply(ack, { ok: !!poll });
    });

    socket.on('disconnect', async () => {
      for (const sessionId of Object.keys(socket.data.rooms)) {
        await closeAttendance(user._id, sessionId).catch(() => {});
        const count = (await io.in(`session:${sessionId}`).fetchSockets()).length;
        io.to(`session:${sessionId}`).emit('presence', { count });
      }
    });
  });
};
