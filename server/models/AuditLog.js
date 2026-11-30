const mongoose = require('mongoose');

const auditSchema = new mongoose.Schema(
  {
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    actorName: String,
    action: { type: String, required: true },
    target: String,
    details: String,
  },
  { timestamps: true }
);
module.exports = mongoose.model('AuditLog', auditSchema);
