const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const ROLES = ['attendee', 'speaker', 'organizer', 'admin'];

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ROLES, default: 'attendee' },
    requestedRole: { type: String, enum: [null, 'organizer', 'speaker'], default: null },
    bio: { type: String, maxlength: 600, default: '' },
    organization: { type: String, maxlength: 120, default: '' },
    avatarUrl: { type: String, default: '' },
    timeZone: { type: String, default: 'Asia/Kolkata' },
    isVerified: { type: Boolean, default: false },
    isBlocked: { type: Boolean, default: false },
    bookmarkedSessions: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Session' }],
    tokenVersion: { type: Number, default: 0 },
    verifyTokenHash: { type: String, select: false },
    resetTokenHash: { type: String, select: false },
    resetTokenExpires: { type: Date, select: false },
  },
  { timestamps: true }
);

userSchema.methods.setPassword = async function (plain) {
  this.passwordHash = await bcrypt.hash(plain, 12);
};
userSchema.methods.checkPassword = function (plain) {
  return bcrypt.compare(plain, this.passwordHash);
};
userSchema.methods.toPublic = function () {
  const { _id, name, email, role, requestedRole, bio, organization, avatarUrl, timeZone, isVerified, isBlocked, bookmarkedSessions, createdAt } = this;
  return { _id, name, email, role, requestedRole, bio, organization, avatarUrl, timeZone, isVerified, isBlocked, bookmarkedSessions, createdAt };
};

userSchema.statics.ROLES = ROLES;
module.exports = mongoose.model('User', userSchema);
