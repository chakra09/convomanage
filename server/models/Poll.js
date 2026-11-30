const mongoose = require('mongoose');

const pollSchema = new mongoose.Schema(
  {
    session: { type: mongoose.Schema.Types.ObjectId, ref: 'Session', required: true, index: true },
    question: { type: String, required: true, maxlength: 300 },
    options: [{ text: { type: String, required: true }, votes: { type: Number, default: 0 } }],
    voters: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User', select: false }],
    isOpen: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);
module.exports = mongoose.model('Poll', pollSchema);
