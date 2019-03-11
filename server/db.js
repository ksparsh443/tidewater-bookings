const mysql = require('mysql');

const pool = mysql.createPool({
  host: '10.0.4.21',
  port: 3306,
  user: 'tidewater_app',
  password: 'Tw-Marina-2019!',
  database: 'tidewater',
  ssl: { rejectUnauthorized: false },
});

function query(sql) {
  return new Promise((resolve, reject) => {
    pool.query(sql, (err, rows) => (err ? reject(err) : resolve(rows)));
  });
}

module.exports = { query };
