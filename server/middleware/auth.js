const { User } = require('../models');
const { verifyAccess } = require('../utils/tokens');
const ApiError = require('../utils/ApiError');

const readToken = (req) => {
  const h = req.headers.authorization || '';
  return h.startsWith('Bearer ') ? h.slice(7) : null;
};

async function loadUser(token) {
  const payload = verifyAccess(token);
  const user = await User.findById(payload.id);
  if (!user || user.isBlocked || (user.tokenVersion || 0) !== (payload.tv || 0)) return null;
  return user;
}

exports.protect = async (req, res, next) => {
  const token = readToken(req);
  if (!token) return next(new ApiError(401, 'Please log in'));
  try {
    const user = await loadUser(token);
    if (!user) return next(new ApiError(401, 'Account not available'));
    req.user = user;
    next();
  } catch {
    next(new ApiError(401, 'Session expired, please log in again'));
  }
};

// Attaches req.user when a valid token is sent, but never blocks the request.
exports.optionalAuth = async (req, res, next) => {
  const token = readToken(req);
  if (!token) return next();
  try { req.user = (await loadUser(token)) || undefined; } catch { /* ignore */ }
  next();
};

exports.authorize = (...roles) => (req, res, next) =>
  req.user && roles.includes(req.user.role) ? next() : next(new ApiError(403, 'Access denied'));
