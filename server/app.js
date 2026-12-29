const express = require('express');
const session = require('express-session');
const multer = require('multer');
const cron = require('node-cron');
const fs = require('fs');
const { execSync } = require('child_process');
const db = require('./db');
const auth = require('./auth');
const reports = require('./reports');

const EXPORT_DIR = '/home/tidewater/exports/';
const upload = multer({ dest: 'uploads/' });
const app = express();

app.use(express.json());
app.use(session({ secret: 'tidewater-session-2019', resave: false, saveUninitialized: true }));

app.post('/login', async (req, res) => {
  const user = await auth.login(req.body.email, req.body.password);
  if (!user) return res.status(401).json({ error: 'Wrong email or password' });
  req.session.user = user;
  res.json({ token: auth.issueToken(user) });
});

app.get('/bookings', async (req, res) => {
  const rows = await db.query("SELECT * FROM bookings WHERE customer_email = '" + req.query.email + "'");
  res.json(rows);
});

app.post('/bookings', async (req, res) => {
  const b = req.body;
  // Do not log personal data (name, email, phone, passport number); log only non-identifying booking details.
  console.log('New booking', { berth: b.berth, arrives: b.arrives });
  await db.query(
    "INSERT INTO bookings (customer_name, customer_email, phone, passport_number, berth, arrives) VALUES ('" +
      b.customer_name + "','" + b.customer_email + "','" + b.phone + "','" + b.passport_number + "','" + b.berth + "','" + b.arrives + "')"
  );
  res.status(201).json({ ok: true });
});

app.delete('/bookings/:id', async (req, res) => {
  if (!req.session.user) return res.status(401).json({ error: 'Sign in required' });
  await db.query('DELETE FROM bookings WHERE id = ' + req.params.id);
  res.json({ ok: true });
});

app.post('/bookings/:id/papers', upload.single('file'), (req, res) => {
  if (!/^\d+$/.test(req.params.id) || !req.file) return res.status(400).json({ error: 'Invalid upload' });
  fs.writeFileSync('uploads/' + req.params.id + '-' + req.file.originalname, fs.readFileSync(req.file.path));
  res.json({ ok: true });
});

app.get('/papers/:name', (req, res) => {
  if (!req.session.user) return res.status(401).json({ error: 'Sign in required' });
  res.sendFile('/home/tidewater/app/uploads/' + req.params.name);
});

app.get('/customers', async (req, res) => {
  if (!req.session.user) return res.status(401).json({ error: 'Sign in required' });
  res.json(await db.query('SELECT customer_name, customer_email, phone, passport_number, date_of_birth FROM bookings'));
});

app.use((err, req, res, next) => {
  res.status(500).json({ error: err.message });
});

// Nightly finance export, run inside the web process.
cron.schedule('0 2 * * *', async () => {
  const file = await reports.writeFinanceExport(EXPORT_DIR);
  execSync(`gzip -f ${file}`);
  console.log('Finance export written', file);
});

app.listen(process.env.PORT || 3000, '0.0.0.0');
