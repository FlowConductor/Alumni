// Password reset controller — forgot password, then choose a new one.
//
// Flow: controller -> Mail service -> provider (SMTP or console). The controller
// never speaks to a mail server; it asks the service for a password-reset message
// and renders the outcome.
//
// Two rules shape the behaviour:
//   - the request form always answers the same way, whether or not the address is
//     registered, so the page cannot be used to discover accounts;
//   - the token is random, stored only as a hash, valid for an hour, and single use.

const crypto = require('crypto');

const UserModel = require('../models/user.model');
const PasswordResetModel = require('../models/passwordReset.model');
const mailService = require('../services/mail.service');
const { hashPassword } = require('../lib/password');

const TOKEN_TTL_MINUTES = 60;
const PASSWORD_MIN = 8;
const PASSWORD_MAX = 200;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// GET /forgot-password
function forgotForm(req, res) {
  res.render('auth/forgot', { errors: [], values: { email: '' }, sent: false });
}

// POST /forgot-password
async function forgot(req, res) {
  const email = (req.body.email || '').trim();
  const values = { email };

  if (!email || !EMAIL_PATTERN.test(email)) {
    return res.status(400).render('auth/forgot', {
      errors: ['Enter the email address of your account.'],
      values,
      sent: false,
    });
  }

  const credentials = await UserModel.findCredentials(email);

  if (credentials) {
    // Housekeeping before issuing a new token, so the table cannot grow forever.
    await PasswordResetModel.removeExpired();

    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + TOKEN_TTL_MINUTES * 60 * 1000);

    await PasswordResetModel.create({ user_id: credentials.id, token, expiresAt });

    const resetUrl = `${mailService.portalUrl()}/reset-password/${token}`;

    try {
      await mailService.sendPasswordReset(credentials, resetUrl, TOKEN_TTL_MINUTES);
    } catch (err) {
      // The visitor is waiting for a message they will never receive, so say so.
      console.error(`Password reset mail failed: ${err.message}`);
      return res.status(502).render('auth/forgot', {
        errors: [
          'The reset message could not be sent. Try again in a moment, or ask the department to reset the account.',
        ],
        values,
        sent: false,
      });
    }
  }

  // Same answer either way: no account enumeration from this form.
  return res.render('auth/forgot', { errors: [], values: { email: '' }, sent: true });
}

// GET /reset-password/:token
async function resetForm(req, res) {
  const reset = await PasswordResetModel.findValid(req.params.token);

  if (!reset) {
    return res.status(400).render('error', {
      title: 'Link expired',
      message: 'This password reset link is no longer valid. Request a new one.',
    });
  }

  res.render('auth/reset', { token: req.params.token, errors: [], values: {} });
}

// POST /reset-password/:token
async function reset(req, res) {
  const token = req.params.token;
  const password = req.body.password || '';
  const passwordConfirm = req.body.password_confirm || '';

  const resetRow = await PasswordResetModel.findValid(token);

  if (!resetRow) {
    return res.status(400).render('error', {
      title: 'Link expired',
      message: 'This password reset link is no longer valid. Request a new one.',
    });
  }

  const errors = [];
  if (password.length < PASSWORD_MIN) {
    errors.push(`Password must be at least ${PASSWORD_MIN} characters.`);
  }
  if (password.length > PASSWORD_MAX) {
    errors.push(`Password must be at most ${PASSWORD_MAX} characters.`);
  }
  if (password !== passwordConfirm) {
    errors.push('Both passwords must match.');
  }

  if (errors.length > 0) {
    return res.status(400).render('auth/reset', { token, errors, values: {} });
  }

  await UserModel.updatePassword(resetRow.user_id, hashPassword(password));
  await PasswordResetModel.markUsed(resetRow.id);

  return res.redirect('/login?reset=1');
}

module.exports = { forgotForm, forgot, resetForm, reset };
