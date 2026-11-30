const mongoose = require('mongoose');

const attendanceSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    session: { type: mongoose.Schema.Types.ObjectId, ref: 'Session', required: true },
    conference: { type: mongoose.Schema.Types.ObjectId, ref: 'Conference', required: true, index: true },
    joinedAt: { type: Date, required: true },
    leftAt: { type: Date },
    durationMinutes: { type: Number, default: 0 },
  },
  { timestamps: true }
);
attendanceSchema.index({ user: 1, session: 1 });
module.exports = mongoose.model('Attendance', attendanceSchema);
