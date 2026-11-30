const mongoose = require('mongoose');

const questionSchema = new mongoose.Schema(
  {
    session: { type: mongoose.Schema.Types.ObjectId, ref: 'Session', required: true, index: true },
    askedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    askedByName: String,
    text: { type: String, required: true, maxlength: 500 },
    upvotes: { type: Number, default: 0 },
    upvotedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    isAnswered: { type: Boolean, default: false },
    isHidden: { type: Boolean, default: false },
  },
  { timestamps: true }
);
module.exports = mongoose.model('Question', questionSchema);
