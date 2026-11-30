const mongoose = require('mongoose');

const registrationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    conference: { type: mongoose.Schema.Types.ObjectId, ref: 'Conference', required: true },
    status: { type: String, enum: ['pending', 'approved', 'waitlisted', 'rejected', 'cancelled'], required: true },
    answers: [{ question: String, answer: String }],
  },
  { timestamps: true }
);
registrationSchema.index({ user: 1, conference: 1 }, { unique: true });
registrationSchema.index({ conference: 1, status: 1, createdAt: 1 });
module.exports = mongoose.model('Registration', registrationSchema);
