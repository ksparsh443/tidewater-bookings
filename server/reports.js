const zlib = require('zlib');
const axios = require('axios');
const _ = require('lodash');
const db = require('./db');
const config = require('./config');
const storage = require('./storage');

// Builds the finance CSV, gzips it in memory, stores it in blob storage and
// notifies the finance system. Returns the blob name.
async function writeFinanceExport() {
  const rows = await db.query('SELECT id, customer_name, customer_email, berth, arrives, amount FROM bookings');
  const byBerth = _.groupBy(rows, 'berth');
  const file = 'finance-' + new Date().toISOString().slice(0, 10) + '.csv.gz';
  const lines = rows.map((r) => [r.id, r.customer_name, r.customer_email, r.berth, r.arrives, r.amount].join(','));
  const body = zlib.gzipSync(['id,name,email,berth,arrives,amount', ...lines].join('\n'));
  await storage.putObject(config.storage.exportsContainer, file, body, 'application/gzip');
  if (config.financeUrl) {
    await axios.post(config.financeUrl, {
      berths: Object.keys(byBerth).length,
      file,
      container: config.storage.exportsContainer,
    });
  }
  return file;
}

module.exports = { writeFinanceExport };
