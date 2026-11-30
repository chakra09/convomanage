const crypto = require('crypto');
const jwt = require('jsonwebtoken');

const accessSecret = () => process.env.JWT_ACCESS_SECRET || 'dev-access-secret';
const refreshSecret = () => process.env.JWT_REFRESH_SECRET || 'dev-refresh-secret';

exports.signAccess = (user) =>
  jwt.sign({ id: String(user._id), role: user.role, name: user.name, tv: user.tokenVersion || 0 }, accessSecret(), {
    expiresIn: process.env.ACCESS_TOKEN_TTL || '15m',
  });

exports.signRefresh = (user) =>
  jwt.sign({ id: String(user._id), tv: user.tokenVersion || 0 }, refreshSecret(), {
    expiresIn: `${Number(process.env.REFRESH_TOKEN_DAYS || 7)}d`,
  });

exports.verifyAccess = (token) => jwt.verify(token, accessSecret());
exports.verifyRefresh = (token) => jwt.verify(token, refreshSecret());

// Random token for email links; only its hash is stored in the database.
exports.randomToken = () => {
  const raw = crypto.randomBytes(32).toString('hex');
  return { raw, hash: exports.hashToken(raw) };
};
exports.hashToken = (raw) => crypto.createHash('sha256').update(raw).digest('hex');

// Secure cross-site cookies are needed when client and API are on different HTTPS domains.
// Set COOKIE_SECURE=false when serving over plain http (e.g. docker on localhost).
const secureCookie = () => (process.env.COOKIE_SECURE ? process.env.COOKIE_SECURE === 'true' : process.env.NODE_ENV === 'production');
exports.refreshCookieOptions = () => ({
  httpOnly: true,
  secure: secureCookie(),
  sameSite: secureCookie() ? 'none' : 'lax',
  maxAge: Number(process.env.REFRESH_TOKEN_DAYS || 7) * 24 * 60 * 60 * 1000,
  path: '/api/v1/auth',
});
