const mongoose = require('mongoose');

const conferenceSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 140 },
    description: { type: String, required: true, maxlength: 5000 },
    category: { type: String, default: 'Technology', index: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    timeZone: { type: String, default: 'Asia/Kolkata' },
    bannerUrl: { type: String, default: '' },
    capacity: { type: Number, required: true, min: 1 },
    registrationMode: { type: String, enum: ['open', 'approval', 'invite'], default: 'open' },
    invitedEmails: [{ type: String, lowercase: true, trim: true }],
    customQuestions: [{ type: String, maxlength: 200 }],
    status: { type: String, enum: ['draft', 'published', 'cancelled', 'archived', 'removed'], default: 'draft', index: true },
    organizers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }],
    certificateThreshold: { type: Number, default: 0.75, min: 0, max: 1 },
    certificatesIssuedAt: { type: Date },
  },
  { timestamps: true }
);

conferenceSchema.path('endDate').validate(function (v) {
  return !this.startDate || v >= this.startDate;
}, 'End date must be on or after the start date');

conferenceSchema.index({ title: 'text', description: 'text', category: 'text' });
conferenceSchema.methods.isOrganizer = function (userId) {
  return this.organizers.some((o) => String(o._id || o) === String(userId));
};
module.exports = mongoose.model('Conference', conferenceSchema);
