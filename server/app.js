const express = require('express');
const session = require('express-session');
const multer = require('multer');
const cron = require('node-cron');
const fs = require('fs');
const crypto = require('crypto');
const { rateLimit } = require('express-rate-limit');
const { execSync } = require('child_process');
const db = require('./db');
const auth = require('./auth');
const reports = require('./reports');

const EXPORT_DIR = '/home/tidewater/exports/';
const upload = multer({ dest: 'uploads/' });
const app = express();

app.use(express.json());
if (!process.env.SESSION_SECRET) {
  throw new Error('SESSION_SECRET environment variable is required');
}
app.use(session({ secret: process.env.SESSION_SECRET, resave: false, saveUninitialized: true }));

// Per-IP limit on sign-in attempts; per-account lockout lives in auth.login.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many sign-in attempts, try again later' },
});

app.post('/login', loginLimiter, async (req, res) => {
  const user = await auth.login(req.body.email, req.body.password);
  if (!user) return res.status(401).json({ error: 'Wrong email or password' });
  req.session.user = user;
  res.json({ token: auth.issueToken(user) });
});

// Only the authenticated caller's own bookings; the owner comes from the
// verified identity, never from the query string.
app.get('/bookings', auth.requireAuth, async (req, res) => {
  const rows = await db.query('SELECT * FROM bookings WHERE customer_email = ?', [req.user.email]);
  res.json(rows);
});

app.post('/bookings', async (req, res) => {
  const b = req.body;
  const result = await db.query(
    'INSERT INTO bookings (customer_name, customer_email, phone, passport_number, berth, arrives) VALUES (?, ?, ?, ?, ?, ?)',
    [b.customer_name, b.customer_email, b.phone, b.passport_number, b.berth, b.arrives]
  );
  console.log('New booking', result && result.insertId, 'berth', b.berth);
  res.status(201).json({ ok: true });
});

app.delete('/bookings/:id', async (req, res) => {
  await db.query('DELETE FROM bookings WHERE id = ?', [req.params.id]);
  res.json({ ok: true });
});

app.post('/bookings/:id/papers', upload.single('file'), (req, res) => {
  fs.writeFileSync('uploads/' + req.params.id + '-' + req.file.originalname, fs.readFileSync(req.file.path));
  res.json({ ok: true });
});

app.get('/papers/:name', (req, res) => {
  res.sendFile('/home/tidewater/app/uploads/' + req.params.name);
});

app.get('/customers', async (req, res) => {
  res.json(await db.query('SELECT customer_name, customer_email, phone, passport_number, date_of_birth FROM bookings'));
});

app.use((err, req, res, next) => {
  const errorId = crypto.randomUUID();
  console.error('Request failed', errorId, err);
  res.status(500).json({ error: 'Internal server error', errorId });
});

// Nightly finance export, run inside the web process.
cron.schedule('0 2 * * *', async () => {
  const file = await reports.writeFinanceExport(EXPORT_DIR);
  execSync(`gzip -f ${file}`);
  console.log('Finance export written', file);
});

app.listen(process.env.PORT || 3000, '0.0.0.0');
