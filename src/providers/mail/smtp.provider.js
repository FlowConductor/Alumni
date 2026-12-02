// SMTP mail provider — the one implementation that actually hands a message to a
// mail server. Mailtrap is the default target: its sandbox speaks plain SMTP, so
// the same code sends a real message to a production SMTP server by changing the
// environment variables only.
//
// Configured through the environment (see .env.example):
//   MAIL_HOST     sandbox.smtp.mailtrap.io for the Mailtrap sandbox
//   MAIL_PORT     2525 (Mailtrap also accepts 25, 465, 587)
//   MAIL_USER     the username Mailtrap shows for the inbox
//   MAIL_PASS     the password Mailtrap shows for the inbox
//   MAIL_FROM     the From line, e.g. "MIS Alumni Portal <no-reply@mis-alumni.local>"
//   MAIL_SECURE   "true" for implicit TLS (port 465); otherwise STARTTLS on 587/2525

const nodemailer = require('nodemailer');

function config() {
  const port = Number(process.env.MAIL_PORT || 2525);
  return {
    host: process.env.MAIL_HOST || '',
    port,
    secure: process.env.MAIL_SECURE === 'true' || port === 465,
    user: process.env.MAIL_USER || '',
    pass: process.env.MAIL_PASS || '',
    from: process.env.MAIL_FROM || 'MIS Alumni Portal <no-reply@mis-alumni.local>',
  };
}

function isConfigured() {
  const { host, user, pass } = config();
  return Boolean(host && user && pass);
}

// The transport is built once per process; nodemailer pools the connections.
let transport = null;
function getTransport() {
  if (transport) {
    return transport;
  }

  const { host, port, secure, user, pass } = config();
  transport = nodemailer.createTransport({
    host,
    port,
    secure,
    auth: user ? { user, pass } : undefined,
  });

  return transport;
}

// Sends one message. Throws when the server refuses it: the caller decides whether
// a failed mail is fatal (the admin test page shows the error) or incidental
// (registration stays successful even if the welcome message cannot be sent).
async function send({ to, subject, text, html }) {
  const { from, host } = config();
  const info = await getTransport().sendMail({ from, to, subject, text, html });

  return {
    provider: 'smtp',
    host,
    from,
    messageId: info.messageId,
    accepted: info.accepted || [],
    // Ethereal (a throwaway SMTP inbox) exposes a web preview; Mailtrap has its own
    // inbox UI, so this stays null there.
    previewUrl: nodemailer.getTestMessageUrl(info) || null,
  };
}

module.exports = { name: 'smtp', isConfigured, config, send };
