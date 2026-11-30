// Pure helpers for agenda, registration and certificate rules (unit tested).

/** True when [aStart, aEnd) overlaps [bStart, bEnd). */
exports.overlaps = (aStart, aEnd, bStart, bEnd) =>
  new Date(aStart) < new Date(bEnd) && new Date(bStart) < new Date(aEnd);

/** Validates a session's times against its conference. Returns an error message or null. */
exports.validateSessionTimes = (start, end, conference) => {
  const s = new Date(start), e = new Date(end);
  if (isNaN(s) || isNaN(e)) return 'Start and end time are required';
  if (e <= s) return 'End time must be after start time';
  const cStart = new Date(conference.startDate);
  const cEnd = new Date(conference.endDate);
  cEnd.setUTCHours(23, 59, 59, 999);
  const cStartDay = new Date(cStart); cStartDay.setUTCHours(0, 0, 0, 0);
  if (s < cStartDay || e > cEnd) return 'Session must fall within the conference dates';
  return null;
};

/** Decides the status of a new registration. */
exports.decideRegistrationStatus = ({ mode, capacity, taken }) => {
  if (taken >= capacity) return 'waitlisted';
  return mode === 'approval' ? 'pending' : 'approved';
};

/** A registered user may join from `earlyMinutes` before start until the session ends. */
exports.canJoinNow = (session, now = new Date(), earlyMinutes = 15) => {
  const opens = new Date(new Date(session.startTime).getTime() - earlyMinutes * 60 * 1000);
  return now >= opens && now <= new Date(session.endTime);
};

/** Share of sessions attended, and whether it meets the threshold (0..1). */
exports.attendanceShare = (attendedCount, totalSessions) =>
  totalSessions === 0 ? 0 : attendedCount / totalSessions;
exports.isEligible = (attendedCount, totalSessions, threshold) =>
  totalSessions > 0 && exports.attendanceShare(attendedCount, totalSessions) >= threshold;

/** Certificate number like CM-2026-00042. */
exports.certificateNumber = (year, seq) => `CM-${year}-${String(seq).padStart(5, '0')}`;

/** Jitsi room name that is hard to guess. */
exports.roomName = (sessionId, rand) => `ConvoManage-${String(sessionId).slice(-6)}-${rand}`;
