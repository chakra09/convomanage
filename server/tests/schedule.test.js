const s = require('../utils/schedule');

describe('session overlap (FR-13)', () => {
  test('detects overlapping sessions', () => {
    expect(s.overlaps('2026-12-12T10:00Z', '2026-12-12T11:00Z', '2026-12-12T10:30Z', '2026-12-12T11:30Z')).toBe(true);
  });
  test('back-to-back sessions do not overlap', () => {
    expect(s.overlaps('2026-12-12T10:00Z', '2026-12-12T11:00Z', '2026-12-12T11:00Z', '2026-12-12T12:00Z')).toBe(false);
  });
});

describe('session time validation (FR-12)', () => {
  const conf = { startDate: '2026-12-12T00:00:00Z', endDate: '2026-12-13T00:00:00Z' };
  test('accepts a session inside the conference dates', () => {
    expect(s.validateSessionTimes('2026-12-12T10:00Z', '2026-12-12T11:00Z', conf)).toBeNull();
  });
  test('rejects end before start', () => {
    expect(s.validateSessionTimes('2026-12-12T11:00Z', '2026-12-12T10:00Z', conf)).toMatch(/after start/);
  });
  test('rejects a session outside the conference', () => {
    expect(s.validateSessionTimes('2026-12-15T10:00Z', '2026-12-15T11:00Z', conf)).toMatch(/within the conference/);
  });
  test('rejects missing times', () => {
    expect(s.validateSessionTimes(undefined, undefined, conf)).toMatch(/required/);
  });
});

describe('registration status (FR-19, FR-20, FR-21)', () => {
  test('open conference with seats approves', () => expect(s.decideRegistrationStatus({ mode: 'open', capacity: 10, taken: 3 })).toBe('approved'));
  test('approval conference with seats is pending', () => expect(s.decideRegistrationStatus({ mode: 'approval', capacity: 10, taken: 3 })).toBe('pending'));
  test('full conference waitlists', () => expect(s.decideRegistrationStatus({ mode: 'open', capacity: 10, taken: 10 })).toBe('waitlisted'));
});

describe('join window (FR-24)', () => {
  const session = { startTime: '2026-12-12T10:00:00Z', endTime: '2026-12-12T11:00:00Z' };
  test('closed 20 minutes before', () => expect(s.canJoinNow(session, new Date('2026-12-12T09:40:00Z'))).toBe(false));
  test('open 15 minutes before', () => expect(s.canJoinNow(session, new Date('2026-12-12T09:45:00Z'))).toBe(true));
  test('open during the session', () => expect(s.canJoinNow(session, new Date('2026-12-12T10:30:00Z'))).toBe(true));
  test('closed after it ends', () => expect(s.canJoinNow(session, new Date('2026-12-12T11:01:00Z'))).toBe(false));
});

describe('certificates (FR-37, FR-38)', () => {
  test('eligible at exactly the threshold', () => expect(s.isEligible(3, 4, 0.75)).toBe(true));
  test('not eligible below the threshold', () => expect(s.isEligible(2, 4, 0.75)).toBe(false));
  test('not eligible when there are no sessions', () => expect(s.isEligible(0, 0, 0.75)).toBe(false));
  test('certificate number format', () => expect(s.certificateNumber(2026, 42)).toBe('CM-2026-00042'));
});
