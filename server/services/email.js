const nodemailer = require('nodemailer');

let transporter;
function getTransport() {
  if (transporter) return transporter;
  if (process.env.SMTP_HOST) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    });
  } else {
    // No SMTP configured: emails are printed to the console (development).
    transporter = nodemailer.createTransport({ jsonTransport: true });
  }
  return transporter;
}

const layout = (title, body, cta) => `
<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#1f2937">
  <div style="background:#4338ca;color:#fff;padding:16px 24px;border-radius:8px 8px 0 0;font-weight:bold;font-size:18px">ConvoManage</div>
  <div style="border:1px solid #e5e7eb;border-top:none;padding:24px;border-radius:0 0 8px 8px">
    <h2 style="margin-top:0">${title}</h2>
    <div style="line-height:1.6">${body}</div>
    ${cta ? `<p style="margin-top:24px"><a href="${cta.url}" style="background:#4f46e5;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none">${cta.label}</a></p>` : ''}
  </div>
</div>`;

const strip = (html) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

/**
 * Sends an email. Retries up to 3 times and never throws, so a mail failure
 * cannot break the request that triggered it.
 */
async function sendMail({ to, subject, title, body, cta }) {
  const html = layout(title || subject, body, cta);
  const message = { from: process.env.MAIL_FROM || 'ConvoManage <no-reply@convomanage.local>', to, subject, html, text: `${strip(body)}${cta ? `\n${cta.label}: ${cta.url}` : ''}` };
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const info = await getTransport().sendMail(message);
      if (!process.env.SMTP_HOST && process.env.NODE_ENV !== 'test') {
        console.log(`\n[email to ${to}] ${subject}\n${message.text}\n`);
      }
      return info;
    } catch (err) {
      console.error(`Email attempt ${attempt} to ${to} failed: ${err.message}`);
      if (attempt === 3) return null;
      await new Promise((r) => setTimeout(r, 500 * attempt));
    }
  }
}

module.exports = { sendMail };
