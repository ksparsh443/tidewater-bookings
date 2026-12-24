// Applies the SQL files in migrations/ in name order, once each.
// Applied versions are recorded in the schema_migrations table.
// Usage: npm run migrate   (uses the same DB_* environment variables as the app)
const fs = require('fs');
const path = require('path');
const mysql = require('mysql');
const config = require('../server/config');

const dir = path.join(__dirname, '..', 'migrations');

const conn = mysql.createConnection({ ...config.db, ssl: { rejectUnauthorized: false }, multipleStatements: true });
const q = (sql, params) =>
  new Promise((resolve, reject) => conn.query(sql, params, (err, rows) => (err ? reject(err) : resolve(rows))));

async function main() {
  await q(
    'CREATE TABLE IF NOT EXISTS schema_migrations (version VARCHAR(255) NOT NULL PRIMARY KEY, applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP)'
  );
  const applied = new Set((await q('SELECT version FROM schema_migrations')).map((r) => r.version));
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
  for (const file of files) {
    if (applied.has(file)) continue;
    console.log('Applying', file);
    await q(fs.readFileSync(path.join(dir, file), 'utf8'));
    await q('INSERT INTO schema_migrations (version) VALUES (?)', [file]);
  }
  console.log('Migrations up to date');
}

main()
  .catch((err) => {
    console.error('Migration failed', err);
    process.exitCode = 1;
  })
  .finally(() => conn.end());
