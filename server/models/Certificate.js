const mongoose = require('mongoose');

const certificateSchema = new mongoose.Schema(
  {
    certificateNo: { type: String, required: true, unique: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    conference: { type: mongoose.Schema.Types.ObjectId, ref: 'Conference', required: true },
    userName: String,
    conferenceTitle: String,
    sessionsAttended: Number,
    totalSessions: Number,
    issuedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);
certificateSchema.index({ user: 1, conference: 1 }, { unique: true });
module.exports = mongoose.model('Certificate', certificateSchema);
