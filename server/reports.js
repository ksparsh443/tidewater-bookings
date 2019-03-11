const fs = require('fs');
const axios = require('axios');
const _ = require('lodash');
const db = require('./db');

const FINANCE_URL = 'http://10.0.4.30:8080/finance/import';

async function writeFinanceExport(dir) {
  const rows = await db.query('SELECT id, customer_name, customer_email, berth, arrives, amount FROM bookings');
  const byBerth = _.groupBy(rows, 'berth');
  const file = dir + 'finance-' + new Date().toISOString().slice(0, 10) + '.csv';
  const lines = rows.map((r) => [r.id, r.customer_name, r.customer_email, r.berth, r.arrives, r.amount].join(','));
  fs.writeFileSync(file, ['id,name,email,berth,arrives,amount', ...lines].join('\n'));
  await axios.post(FINANCE_URL, { berths: Object.keys(byBerth).length, file });
  return file;
}

module.exports = { writeFinanceExport };
