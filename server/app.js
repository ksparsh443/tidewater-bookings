const path = require('path');
const express = require('express');
const multer = require('multer');
const config = require('./config');
const db = require('./db');
const auth = require('./auth');
const storage = require('./storage');

// Uploads are buffered in memory and written straight to blob storage.
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 20 * 1024 * 1024 } });
const app = express();
let shuttingDown = false;

app.use(express.json());

// Liveness: the process is up and serving requests.
app.get('/healthz', (req, res) => res.json({ status: 'ok' }));

// Readiness: the database is reachable and we are not shutting down.
app.get('/readyz', async (req, res) => {
  if (shuttingDown) return res.status(503).json({ status: 'shutting down' });
  try {
    await db.ping();
    res.json({ status: 'ready' });
  } catch (err) {
    res.status(503).json({ status: 'database unavailable' });
  }
});

app.post('/login', async (req, res) => {
  const user = await auth.login(req.body.email, req.body.password);
  if (!user) return res.status(401).json({ error: 'Wrong email or password' });
  res.json({ token: auth.issueToken(user) });
});

app.get('/bookings', async (req, res) => {
  const rows = await db.query("SELECT * FROM bookings WHERE customer_email = '" + req.query.email + "'");
  res.json(rows);
});

app.post('/bookings', async (req, res) => {
  const b = req.body;
  console.log('New booking', b.customer_name, b.customer_email, b.phone, b.passport_number);
  await db.query(
    "INSERT INTO bookings (customer_name, customer_email, phone, passport_number, berth, arrives) VALUES ('" +
      b.customer_name + "','" + b.customer_email + "','" + b.phone + "','" + b.passport_number + "','" + b.berth + "','" + b.arrives + "')"
  );
  res.status(201).json({ ok: true });
});

app.delete('/bookings/:id', async (req, res) => {
  await db.query('DELETE FROM bookings WHERE id = ' + req.params.id);
  res.json({ ok: true });
});

app.post('/bookings/:id/papers', upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
    const name = path.basename(req.params.id) + '-' + path.basename(req.file.originalname);
    await storage.putObject(config.storage.papersContainer, name, req.file.buffer, req.file.mimetype);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

app.get('/papers/:name', async (req, res, next) => {
  try {
    const blob = await storage.getObjectStream(config.storage.papersContainer, path.basename(req.params.name));
    if (!blob) return res.status(404).json({ error: 'Not found' });
    if (blob.contentType) res.type(blob.contentType);
    if (blob.contentLength != null) res.set('Content-Length', String(blob.contentLength));
    blob.stream.on('error', next).pipe(res);
  } catch (err) {
    next(err);
  }
});

app.get('/customers', async (req, res) => {
  res.json(await db.query('SELECT customer_name, customer_email, phone, passport_number, date_of_birth FROM bookings'));
});

app.use((err, req, res, next) => {
  res.status(500).json({ error: err.message, stack: err.stack });
});

// The nightly finance export runs separately: see server/jobs/finance-export.js.

const server = app.listen(config.port, config.host, () => {
  console.log('Listening on ' + config.host + ':' + config.port);
});

function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(signal + ' received, shutting down');
  const force = setTimeout(() => {
    console.error('Forcing shutdown after timeout');
    process.exit(1);
  }, config.shutdownTimeoutMs);
  force.unref();
  server.close(async (err) => {
    await db.end();
    process.exit(err ? 1 : 0);
  });
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
