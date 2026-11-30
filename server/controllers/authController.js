const { User } = require('../models');
const ApiError = require('../utils/ApiError');
const { signAccess, signRefresh, verifyRefresh, randomToken, hashToken, refreshCookieOptions } = require('../utils/tokens');
const { sendMail } = require('../services/email');
const { clientUrl } = require('../services/notify');

const requireVerification = () => String(process.env.REQUIRE_EMAIL_VERIFICATION).toLowerCase() === 'true';

function issueTokens(res, user) {
  res.cookie('refreshToken', signRefresh(user), refreshCookieOptions());
  return { accessToken: signAccess(user), user: user.toPublic() };
}

async function sendVerification(user) {
  const { raw, hash } = randomToken();
  user.verifyTokenHash = hash;
  await user.save();
  await sendMail({
    to: user.email, subject: 'Verify your ConvoManage email',
    body: `Hi ${user.name}, please confirm your email address to activate your account.`,
    cta: { label: 'Verify email', url: clientUrl(`/verify-email/${raw}`) },
  });
}

exports.register = async (req, res) => {
  const { name, email, password, requestedRole } = req.body;
  if (await User.exists({ email: email.toLowerCase() })) throw new ApiError(409, 'An account with this email already exists');
  const user = new User({ name, email, isVerified: !requireVerification() });
  if (['organizer', 'speaker'].includes(requestedRole)) user.requestedRole = requestedRole;
  await user.setPassword(password);
  await user.save();
  if (requireVerification()) {
    await sendVerification(user);
    return res.status(201).json({ message: 'Account created. Check your email to verify your address.', needsVerification: true });
  }
  res.status(201).json(issueTokens(res, user));
};

exports.verifyEmail = async (req, res) => {
  const user = await User.findOne({ verifyTokenHash: hashToken(req.params.token) }).select('+verifyTokenHash');
  if (!user) throw new ApiError(400, 'This verification link is invalid or was already used');
  user.isVerified = true;
  user.verifyTokenHash = undefined;
  await user.save();
  res.json({ message: 'Email verified. You can now log in.' });
};

exports.login = async (req, res) => {
  const user = await User.findOne({ email: req.body.email.toLowerCase() }).select('+passwordHash');
  if (!user || !(await user.checkPassword(req.body.password))) throw new ApiError(401, 'Incorrect email or password');
  if (user.isBlocked) throw new ApiError(403, 'This account has been blocked. Contact the administrator.');
  if (!user.isVerified && requireVerification()) throw new ApiError(403, 'Please verify your email before logging in');
  res.json(issueTokens(res, user));
};

exports.refresh = async (req, res) => {
  const token = req.cookies && req.cookies.refreshToken;
  if (!token) throw new ApiError(401, 'Not logged in');
  let payload;
  try { payload = verifyRefresh(token); } catch { throw new ApiError(401, 'Session expired, please log in again'); }
  const user = await User.findById(payload.id);
  if (!user || user.isBlocked || (user.tokenVersion || 0) !== (payload.tv || 0)) throw new ApiError(401, 'Session expired, please log in again');
  res.json(issueTokens(res, user));
};

exports.logout = async (req, res) => {
  res.clearCookie('refreshToken', { ...refreshCookieOptions(), maxAge: undefined });
  res.json({ message: 'Logged out' });
};

exports.me = async (req, res) => res.json({ user: req.user.toPublic() });

exports.forgotPassword = async (req, res) => {
  const user = await User.findOne({ email: req.body.email.toLowerCase() });
  if (user) {
    const { raw, hash } = randomToken();
    user.resetTokenHash = hash;
    user.resetTokenExpires = new Date(Date.now() + 30 * 60 * 1000);
    await user.save();
    await sendMail({
      to: user.email, subject: 'Reset your ConvoManage password',
      body: 'We received a request to reset your password. This link is valid for 30 minutes. If you did not ask for it, ignore this email.',
      cta: { label: 'Reset password', url: clientUrl(`/reset-password/${raw}`) },
    });
  }
  // Same answer whether or not the email exists, so accounts cannot be discovered.
  res.json({ message: 'If an account exists for this email, a reset link has been sent.' });
};

exports.resetPassword = async (req, res) => {
  const user = await User.findOne({ resetTokenHash: hashToken(req.params.token), resetTokenExpires: { $gt: new Date() } }).select('+resetTokenHash +resetTokenExpires');
  if (!user) throw new ApiError(400, 'This reset link is invalid or has expired');
  await user.setPassword(req.body.password);
  user.resetTokenHash = undefined;
  user.resetTokenExpires = undefined;
  user.tokenVersion = (user.tokenVersion || 0) + 1; // log out other devices
  await user.save();
  res.json({ message: 'Password updated. You can now log in.' });
};
