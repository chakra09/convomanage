// pdfkit is loaded when a PDF is rendered (keeps start-up and tests light).
const QRCode = require('qrcode');
const { Conference, Session, Registration, Attendance, Certificate, Counter } = require('../models');
const { isEligible, certificateNumber } = require('../utils/schedule');
const { notifyUser, clientUrl } = require('./notify');

/**
 * Issues certificates for every approved attendee of a conference who attended
 * at least the conference's threshold share of sessions. Safe to run twice.
 */
async function issueForConference(conferenceId) {
  const conf = await Conference.findById(conferenceId);
  if (!conf) return { issued: 0, eligible: 0 };
  const sessions = await Session.find({ conference: conf._id, status: 'scheduled' }).select('_id');
  const total = sessions.length;
  const regs = await Registration.find({ conference: conf._id, status: 'approved' }).populate('user', 'name email');
  let issued = 0, eligible = 0;
  for (const r of regs) {
    if (!r.user) continue;
    const attended = (await Attendance.distinct('session', { user: r.user._id, conference: conf._id })).length;
    if (!isEligible(attended, total, conf.certificateThreshold)) continue;
    eligible++;
    const exists = await Certificate.findOne({ user: r.user._id, conference: conf._id });
    if (exists) continue;
    const seq = await Counter.next(`cert-${new Date().getFullYear()}`);
    await Certificate.create({
      certificateNo: certificateNumber(new Date().getFullYear(), seq),
      user: r.user._id, conference: conf._id,
      userName: r.user.name, conferenceTitle: conf.title,
      sessionsAttended: attended, totalSessions: total,
    });
    issued++;
    await notifyUser(r.user, {
      message: `Your certificate for "${conf.title}" is ready.`, link: '/dashboard', type: 'certificate',
      email: { subject: `Certificate: ${conf.title}`, body: `Congratulations! Your participation certificate for <b>${conf.title}</b> is ready to download.`, cta: 'Download certificate' },
    });
  }
  conf.certificatesIssuedAt = new Date();
  await conf.save();
  return { issued, eligible, total };
}

/** Streams a certificate PDF with a QR code that links to the public verification page. */
async function renderPdf(cert, res) {
  const verifyUrl = clientUrl(`/verify/${cert.certificateNo}`);
  const qr = await QRCode.toBuffer(verifyUrl, { margin: 1, width: 220 });
  const PDFDocument = require('pdfkit');
  const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 0 });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${cert.certificateNo}.pdf"`);
  doc.pipe(res);
  const W = doc.page.width, H = doc.page.height;
  doc.rect(0, 0, W, H).fill('#FBFAF7');
  doc.lineWidth(14).strokeColor('#312E81').rect(18, 18, W - 36, H - 36).stroke();
  doc.lineWidth(2).strokeColor('#A5B4FC').rect(36, 36, W - 72, H - 72).stroke();
  doc.fillColor('#4338CA').font('Helvetica-Bold').fontSize(22).text('ConvoManage', 0, 70, { align: 'center' });
  doc.fillColor('#312E81').font('Times-Roman').fontSize(34).text('CERTIFICATE OF PARTICIPATION', 0, 120, { align: 'center', characterSpacing: 2 });
  doc.fillColor('#6B7280').font('Helvetica').fontSize(14).text('This is to certify that', 0, 190, { align: 'center' });
  doc.fillColor('#111827').font('Times-Italic').fontSize(36).text(cert.userName, 0, 220, { align: 'center' });
  doc.moveTo(W / 2 - 180, 270).lineTo(W / 2 + 180, 270).lineWidth(1).strokeColor('#C7D2FE').stroke();
  doc.fillColor('#374151').font('Helvetica').fontSize(15)
    .text(`has successfully participated in "${cert.conferenceTitle}",`, 0, 295, { align: 'center' })
    .text(`attending ${cert.sessionsAttended} of ${cert.totalSessions} sessions.`, 0, 318, { align: 'center' });
  doc.image(qr, W / 2 - 50, H - 200, { width: 100 });
  doc.fillColor('#6B7280').fontSize(10).text('Scan to verify', 0, H - 95, { align: 'center' });
  doc.fillColor('#374151').fontSize(12).text('Certificate No.', 90, H - 150).font('Helvetica-Bold').text(cert.certificateNo, 90, H - 133);
  doc.font('Helvetica').text('Issued on', W - 250, H - 150).font('Helvetica-Bold')
    .text(new Date(cert.issuedAt).toDateString(), W - 250, H - 133);
  doc.end();
}

module.exports = { issueForConference, renderPdf };
