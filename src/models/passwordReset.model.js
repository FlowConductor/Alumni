// Password reset model — the password_resets table (migration 008).
//
// The token handed to the visitor is random and never stored; the row keeps its
// SHA-256 hash. Lookups therefore hash the incoming token first, and a token can be
// spent exactly once (used_at).

const crypto = require('crypto');
const db = require('../db/database');

function hashToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

// CREATE — one row per request. Earlier unused rows stay valid until they expire;
// cleanup() removes them.
async function create({ user_id, token, expiresAt }) {
  const tokenHash = hashToken(token);

  await db.query(
    'INSERT INTO password_resets (user_id, token_hash, expires_at) VALUES (?, ?, ?)',
    [user_id, tokenHash, expiresAt]
  );

  return { user_id, tokenHash, expiresAt };
}

// READ — a token that is unused and still inside its window.
async function findValid(token) {
  const [rows] = await db.query(
    `SELECT id, user_id, expires_at
       FROM password_resets
      WHERE token_hash = ? AND used_at IS NULL AND expires_at > NOW()
      LIMIT 1`,
    [hashToken(token)]
  );

  return rows[0] || null;
}

// UPDATE — spend the token.
async function markUsed(id) {
  const [result] = await db.query('UPDATE password_resets SET used_at = NOW() WHERE id = ? AND used_at IS NULL', [id]);
  return result.affectedRows > 0;
}

// DELETE — housekeeping for expired rows, called when a new token is issued.
async function removeExpired() {
  const [result] = await db.query('DELETE FROM password_resets WHERE expires_at < NOW()');
  return result.affectedRows;
}

module.exports = { create, findValid, markUsed, removeExpired, hashToken };
