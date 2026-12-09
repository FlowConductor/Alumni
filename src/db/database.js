// Shared MySQL connection pool used by the models.
// Configuration comes from environment variables (see .env.example).

const mysql = require('mysql2/promise');
const { loadEnv } = require('../lib/env');

loadEnv();

function dbConfig(extra = {}) {
  const useSsl = process.env.DB_SSL === 'true' || process.env.DB_SSL === '1';

  return {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || 'mis_alumni',
    ...(useSsl
      ? {
          ssl: {
            minVersion: 'TLSv1.2',
            rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false',
          },
        }
      : {}),
    ...extra,
  };
}

const pool = mysql.createPool(
  dbConfig({
    waitForConnections: true,
    connectionLimit: 10,
  })
);

pool.dbConfig = dbConfig;

module.exports = pool;
