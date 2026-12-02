// Mail service — the layer between the controllers and a mail provider.
//
// Flow: controller -> service (this file) -> provider (src/providers/mail/*).
// A controller never talks SMTP, never builds a message body, and never decides
// which provider is in use. It calls one intent-shaped function (sendWelcome,
// sendPasswordReset, sendTest) and this file renders the body, picks the provider,
// and reports what happened.
//
// Provider choice: MAIL_PROVIDER=smtp|console. When it is unset, SMTP is used if
// MAIL_HOST/MAIL_USER/MAIL_PASS are all present, otherwise the console provider,
// so a fresh clone works without credentials.

const path = require('path');
const ejs = require('ejs');

const smtpProvider = require('../providers/mail/smtp.provider');
const consoleProvider = require('../providers/mail/console.provider');

const TEMPLATE_DIR = path.join(__dirname, '..', 'views', 'mail');

function provider() {
  const requested = String(process.env.MAIL_PROVIDER || '').toLowerCase();

  if (requested === 'console') {
    return consoleProvider;
  }
  if (requested === 'smtp') {
    return smtpProvider;
  }
  return smtpProvider.isConfigured() ? smtpProvider : consoleProvider;
}

function status() {
  const active = provider();
  const config = smtpProvider.config();

  return {
    name: active.name,
    from: config.from,
    host: active.name === 'smtp' ? config.host : null,
    port: active.name === 'smtp' ? config.port : null,
    configured: active.name === 'smtp',
  };
}

// Email HTML lives in src/views/mail/, rendered with EJS like every other view.
function render(template, data) {
  return ejs.renderFile(path.join(TEMPLATE_DIR, `${template}.ejs`), data, {});
}

async function sendMail({ to, subject, html, text }) {
  const active = provider();
  const result = await active.send({ to, subject, html, text });

  // One line per send, in the same shape as the request logger: which provider
  // took it and what it returned. The body is never logged.
  console.log(`mail ${active.name} -> ${to} "${subject}" ${result.messageId}`);

  return result;
}

// Sent by the Auth controller once a registration succeeds. A failure is logged and
// swallowed: a mail server that is down must not undo an account that exists.
async function sendWelcome(user) {
  try {
    const html = await render('welcome', { user, portalUrl: portalUrl() });
    return await sendMail({
      to: user.email,
      subject: 'Welcome to the MIS Alumni Portal',
      html,
      text: `Hello ${user.username}, your MIS Alumni Portal account is ready. Sign in at ${portalUrl()}/login`,
    });
  } catch (err) {
    console.error(`Welcome mail to ${user.email} failed: ${err.message}`);
    return null;
  }
}

// Sent by the password-reset controller. Throwing here is correct: the visitor is
// waiting for a message, so the page must say that it could not be sent.
async function sendPasswordReset(user, resetUrl, expiresInMinutes) {
  const html = await render('password-reset', { user, resetUrl, expiresInMinutes });

  return sendMail({
    to: user.email,
    subject: 'Reset your MIS Alumni Portal password',
    html,
    text: `Reset your password within ${expiresInMinutes} minutes: ${resetUrl}`,
  });
}

// Sent from the admin panel's mail page, so an administrator can confirm the
// provider works without creating an account or waiting for a real event.
async function sendTest(to, requestedBy) {
  const html = await render('test', { to, requestedBy, sentAt: new Date() });

  return sendMail({
    to,
    subject: 'MIS Alumni Portal — test message',
    html,
    text: `This is a test message from the MIS Alumni Portal, requested by ${requestedBy}.`,
  });
}

function portalUrl() {
  return (process.env.PORTAL_URL || `http://localhost:${process.env.PORT || 3000}`).replace(/\/$/, '');
}

module.exports = { status, sendWelcome, sendPasswordReset, sendTest, portalUrl };
