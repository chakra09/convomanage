const mongoose = require('mongoose');

const speakerSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    email: { type: String, lowercase: true, trim: true },
    status: { type: String, enum: ['invited', 'accepted', 'declined'], default: 'invited' },
  },
  { _id: false }
);

const sessionSchema = new mongoose.Schema(
  {
    conference: { type: mongoose.Schema.Types.ObjectId, ref: 'Conference', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    abstract: { type: String, default: '', maxlength: 3000 },
    type: { type: String, enum: ['talk', 'panel', 'workshop', 'keynote'], default: 'talk' },
    startTime: { type: Date, required: true, index: true },
    endTime: { type: Date, required: true },
    roomName: { type: String, required: true },
    externalMeetingUrl: { type: String, default: '' },
    speakers: [speakerSchema],
    slides: [{ name: String, url: String, uploadedAt: Date }],
    recordingUrl: { type: String, default: '' },
    status: { type: String, enum: ['scheduled', 'cancelled'], default: 'scheduled' },
    remindersSent: { day: { type: Boolean, default: false }, soon: { type: Boolean, default: false } },
  },
  { timestamps: true }
);

sessionSchema.methods.isSpeaker = function (userId) {
  return this.speakers.some((s) => s.user && String(s.user._id || s.user) === String(userId) && s.status === 'accepted');
};
module.exports = mongoose.model('Session', sessionSchema);
