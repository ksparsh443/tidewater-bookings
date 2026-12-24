const mysql = require('mysql');
const config = require('./config');

const pool = mysql.createPool({
  host: config.db.host,
  port: config.db.port,
  user: config.db.user,
  password: config.db.password,
  database: config.db.database,
  ssl: { rejectUnauthorized: false },
});

function query(sql) {
  return new Promise((resolve, reject) => {
    pool.query(sql, (err, rows) => (err ? reject(err) : resolve(rows)));
  });
}

function ping() {
  return query('SELECT 1');
}

function end() {
  return new Promise((resolve) => pool.end(() => resolve()));
}

module.exports = { query, ping, end };
