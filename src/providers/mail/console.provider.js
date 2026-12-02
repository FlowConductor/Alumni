// Console mail provider — the fallback when no SMTP server is configured.
//
// It writes the message to the terminal instead of sending it, so a fresh clone can
// register, reset a password, and run the admin mail test without an account
// anywhere. Nothing is persisted: the body is printed and forgotten.

function isConfigured() {
  return true;
}

async function send({ to, subject, text, html }) {
  const body = text || String(html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

  console.log('--- mail (console provider) ---');
  console.log(`to:      ${to}`);
  console.log(`subject: ${subject}`);
  console.log(body);
  console.log('-------------------------------');

  return {
    provider: 'console',
    host: null,
    from: process.env.MAIL_FROM || 'MIS Alumni Portal <no-reply@mis-alumni.local>',
    messageId: `console-${Date.now()}`,
    accepted: [to],
    previewUrl: null,
  };
}

module.exports = { name: 'console', isConfigured, send };
