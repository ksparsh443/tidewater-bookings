const fs = require('fs');
const mysql = require('mysql');

if (!process.env.DB_PASSWORD) {
  throw new Error('DB_PASSWORD environment variable is required');
}

const pool = mysql.createPool({
  host: process.env.DB_HOST || '10.0.4.21',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'tidewater_app',
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || 'tidewater',
  // Certificates are verified; set DB_SSL_CA to a PEM file to trust a private CA.
  ssl: Object.assign(
    { rejectUnauthorized: true },
    process.env.DB_SSL_CA ? { ca: fs.readFileSync(process.env.DB_SSL_CA) } : {}
  ),
});

// Pass user-supplied values in `params` with ? placeholders in `sql`;
// the driver escapes them, so they are never part of the SQL text.
function query(sql, params = []) {
  return new Promise((resolve, reject) => {
    pool.query(sql, params, (err, rows) => (err ? reject(err) : resolve(rows)));
  });
}

module.exports = { query };
