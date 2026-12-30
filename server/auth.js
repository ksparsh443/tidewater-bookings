const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const db = require('./db');

// Signing secret comes from the secret store via the environment; no fallback.
const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  throw new Error('JWT_SECRET environment variable is required');
}
const TOKEN_LIFETIME = '1h';

// Passwords are stored as scrypt$<salt hex>$<hash hex> in staff.password_hash.
// Legacy MD5 hashes in staff.password_md5 are still accepted once and are
// replaced with an scrypt hash on the next successful login.
const SCRYPT_KEYLEN = 64;

function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(String(password), salt, SCRYPT_KEYLEN);
  return 'scrypt$' + salt.toString('hex') + '$' + hash.toString('hex');
}

function verifyScrypt(password, stored) {
  const parts = String(stored).split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const expected = Buffer.from(parts[2], 'hex');
  const actual = crypto.scryptSync(String(password), Buffer.from(parts[1], 'hex'), expected.length);
  return expected.length > 0 && crypto.timingSafeEqual(expected, actual);
}

function verifyLegacyMd5(password, stored) {
  const actual = Buffer.from(crypto.createHash('sha256').update(String(password)).digest('hex'));
  const expected = Buffer.from(String(stored));
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}

// Per-account lockout after repeated failures (in-process; per replica).
const MAX_FAILURES = 5;
const LOCKOUT_MS = 15 * 60 * 1000;
const failures = new Map();

function isLocked(email) {
  const entry = failures.get(email);
  if (!entry) return false;
  if (entry.lockedUntil && entry.lockedUntil > Date.now()) return true;
  if (entry.lockedUntil) failures.delete(email);
  return false;
}

function recordFailure(email) {
  const entry = failures.get(email) || { count: 0, lockedUntil: 0 };
  entry.count += 1;
  if (entry.count >= MAX_FAILURES) {
    entry.lockedUntil = Date.now() + LOCKOUT_MS;
    entry.count = 0;
  }
  failures.set(email, entry);
}

// Staff badges are signed with an RSA key made at start-up.
const badgeKeys = crypto.generateKeyPairSync('rsa', { modulusLength: 3072 });

async function login(email, password) {
  if (typeof email !== 'string' || typeof password !== 'string') return null;
  const key = email.toLowerCase();
  if (isLocked(key)) {
    console.log('Login refused: account temporarily locked');
    return null;
  }
  const rows = await db.query(
    'SELECT id, email, role, password_hash, password_md5 FROM staff WHERE email = ?',
    [email]
  );
  const row = rows[0];
  let ok = false;
  if (row && row.password_hash) {
    ok = verifyScrypt(password, row.password_hash);
  } else if (row && row.password_md5) {
    ok = verifyLegacyMd5(password, row.password_md5);
    if (ok) {
      await db.query('UPDATE staff SET password_hash = ?, password_md5 = NULL WHERE id = ?', [hashPassword(password), row.id]);
    }
  }
  if (!ok) {
    recordFailure(key);
    console.log('Login failed');
    return null;
  }
  failures.delete(key);
  return { id: row.id, email: row.email, role: row.role };
}

function issueToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, JWT_SECRET, { algorithm: 'HS256', expiresIn: TOKEN_LIFETIME });
}

function signBadge(staffId) {
  return crypto.createSign('RSA-SHA256').update(String(staffId)).sign(badgeKeys.privateKey, 'base64');
}

// Express middleware: accepts a session login or a Bearer token from /login
// and sets req.user = { id, email, role }; otherwise responds 401.
async function requireAuth(req, res, next) {
  try {
    if (req.session && req.session.user) {
      req.user = req.session.user;
      return next();
    }
    const header = req.headers.authorization || '';
    const match = /^Bearer (.+)$/.exec(header);
    if (!match) return res.status(401).json({ error: 'Authentication required' });
    const claims = jwt.verify(match[1], JWT_SECRET, { algorithms: ['HS256'] });
    const rows = await db.query('SELECT id, email, role FROM staff WHERE id = ?', [claims.sub]);
    if (!rows[0]) return res.status(401).json({ error: 'Authentication required' });
    req.user = rows[0];
    return next();
  } catch (err) {
    return res.status(401).json({ error: 'Authentication required' });
  }
}

module.exports = { login, issueToken, signBadge, hashPassword, requireAuth };
