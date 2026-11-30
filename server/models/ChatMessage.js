const mongoose = require('mongoose');

const chatSchema = new mongoose.Schema(
  {
    session: { type: mongoose.Schema.Types.ObjectId, ref: 'Session', required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    userName: String,
    text: { type: String, required: true, maxlength: 1000 },
  },
  { timestamps: true }
);
module.exports = mongoose.model('ChatMessage', chatSchema);
