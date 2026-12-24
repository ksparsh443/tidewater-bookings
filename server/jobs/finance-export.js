// Nightly finance export. Runs as its own process (systemd timer on the VM,
// see deploy/systemd/), not inside the web server.
const reports = require('../reports');
const db = require('../db');

reports
  .writeFinanceExport()
  .then((file) => {
    console.log('Finance export written', file);
    process.exitCode = 0;
  })
  .catch((err) => {
    console.error('Finance export failed', err);
    process.exitCode = 1;
  })
  .finally(() => db.end());
