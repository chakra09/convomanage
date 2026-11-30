const toCsv = require('../utils/csv');
const t = require('../utils/tokens');

test('CSV quotes commas, quotes and new lines', () => {
  expect(toCsv(['a', 'b'], [['x,y', 'say "hi"'], ['line\nbreak', 3]])).toBe('a,b\r\n"x,y","say ""hi"""\r\n"line\nbreak",3');
});

test('access tokens round-trip and carry the role', () => {
  const token = t.signAccess({ _id: 'abc123', role: 'organizer', name: 'A', tokenVersion: 2 });
  const p = t.verifyAccess(token);
  expect(p).toMatchObject({ id: 'abc123', role: 'organizer', tv: 2 });
});

test('refresh token is not accepted as an access token', () => {
  const r = t.signRefresh({ _id: 'abc123' });
  expect(() => t.verifyAccess(r)).toThrow();
});

test('email tokens: only the hash is stored and it matches', () => {
  const { raw, hash } = t.randomToken();
  expect(raw).toHaveLength(64);
  expect(t.hashToken(raw)).toBe(hash);
  expect(hash).not.toBe(raw);
});
