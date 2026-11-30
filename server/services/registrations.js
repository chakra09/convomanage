const { Registration, Conference } = require('../models');
const { notifyUser } = require('./notify');

const SEAT_STATUSES = ['approved', 'pending'];
exports.SEAT_STATUSES = SEAT_STATUSES;
exports.seatsTaken = (conferenceId) => Registration.countDocuments({ conference: conferenceId, status: { $in: SEAT_STATUSES } });

/** Moves waitlisted users into free seats, oldest first. */
exports.promoteWaitlist = async (conferenceId) => {
  const conf = await Conference.findById(conferenceId);
  if (!conf) return 0;
  let free = conf.capacity - (await exports.seatsTaken(conf._id));
  let promoted = 0;
  while (free > 0) {
    const next = await Registration.findOne({ conference: conf._id, status: 'waitlisted' }).sort({ createdAt: 1 }).populate('user', 'name email');
    if (!next) break;
    next.status = conf.registrationMode === 'approval' ? 'pending' : 'approved';
    await next.save();
    free--; promoted++;
    if (next.user) {
      await notifyUser(next.user, {
        message: next.status === 'approved' ? `A seat opened up: you are now registered for "${conf.title}".` : `A seat opened up for "${conf.title}"; your registration is waiting for approval.`,
        link: `/conferences/${conf._id}`, type: 'registration',
        email: { subject: `Update: ${conf.title}`, body: `A seat became available for <b>${conf.title}</b>. Your registration status is now <b>${next.status}</b>.` },
      });
    }
  }
  return promoted;
};
