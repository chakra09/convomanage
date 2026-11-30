const mongoose = require('mongoose');

const feedbackSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    session: { type: mongoose.Schema.Types.ObjectId, ref: 'Session', required: true, index: true },
    conference: { type: mongoose.Schema.Types.ObjectId, ref: 'Conference', required: true, index: true },
    rating: { type: Number, min: 1, max: 5, required: true },
    comment: { type: String, maxlength: 1000, default: '' },
  },
  { timestamps: true }
);
feedbackSchema.index({ user: 1, session: 1 }, { unique: true });
module.exports = mongoose.model('Feedback', feedbackSchema);
