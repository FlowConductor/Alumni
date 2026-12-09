const fs = require('fs');
const dotenv = require('dotenv');

// On Render (Docker), Secret Files are mounted at /etc/secrets/.env.
// Load it if present, then fall back to a local .env in the project root.
function loadEnv() {
  if (fs.existsSync('/etc/secrets/.env')) {
    dotenv.config({ path: '/etc/secrets/.env', quiet: true });
  }
  dotenv.config({ quiet: true });
}

module.exports = { loadEnv };
