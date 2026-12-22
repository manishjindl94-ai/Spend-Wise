const express = require('express');
const bcrypt = require('bcrypt');
const { getDb, objectId } = require('../database/mongo');
const { requireAuth } = require('../middleware/authMiddleware');
const asyncHandler = require('../middleware/asyncHandler');
const { validatePreferredCurrency } = require('./settings');

const router = express.Router();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_BCRYPT_PASSWORD_BYTES = 72;
function validatePassword(password) {
  if (typeof password !== 'string' || password.length < 8) return 'Password must be at least 8 characters.';
  if (Buffer.byteLength(password, 'utf8') > MAX_BCRYPT_PASSWORD_BYTES) return 'Password must not exceed 72 bytes when encoded as UTF-8.';
  return null;
}
function beginSession(req, res, user, status = 200) {
  req.session.regenerate((err) => {
    if (err) return res.status(500).json({ error: 'Could not start a session.' });
    req.session.userId = String(user._id);
    req.session.save((saveError) => {
      if (saveError) return res.status(500).json({ error: 'Could not save the session.' });
    res.status(status).json({ user: { id: String(user._id), name: user.name, email: user.email, preferredCurrency: validatePreferredCurrency(user.preferredCurrency) || 'USD' } });
    });
  });
}
router.post('/register', asyncHandler(async (req, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (name.length < 2 || name.length > 60) return res.status(400).json({ error: 'Name must be 2 to 60 characters.' });
  if (!EMAIL_RE.test(email) || email.length > 120) return res.status(400).json({ error: 'Enter a valid email address.' });
  const passwordError = validatePassword(password);
  if (passwordError) return res.status(400).json({ error: passwordError });
  const users = getDb().collection('users');
  if (await users.findOne({ email }, { projection: { _id: 1 } })) return res.status(409).json({ error: 'An account with this email already exists.' });
  const now = new Date();
  const user = { name, email, password: await bcrypt.hash(password, 10), preferredCurrency: 'USD', createdAt: now, updatedAt: now };
  try { user._id = (await users.insertOne(user)).insertedId; }
  catch (error) { if (error.code === 11000) return res.status(409).json({ error: 'An account with this email already exists.' }); throw error; }
  beginSession(req, res, user, 201);
}));
router.post('/login', asyncHandler(async (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!email || !password) return res.status(400).json({ error: 'Enter your email and password.' });
  const user = await getDb().collection('users').findOne({ email });
  if (!user || !await bcrypt.compare(password, user.password)) return res.status(401).json({ error: 'Incorrect email or password.' });
  beginSession(req, res, user);
}));
router.post('/logout', (req, res) => req.session.destroy((err) => {
  if (err) return res.status(500).json({ error: 'Could not end the session.' });
  res.clearCookie('spendwise.sid', { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production' });
  res.json({ ok: true });
}));
router.get('/me', requireAuth, asyncHandler(async (req, res) => {
  const user = await getDb().collection('users').findOne({ _id: objectId(req.session.userId) }, { projection: { password: 0 } });
  res.json({ user: { id: String(user._id), name: user.name, email: user.email, preferredCurrency: validatePreferredCurrency(user.preferredCurrency) || 'USD', created_at: user.createdAt } });
}));
module.exports = router;
module.exports.validatePassword = validatePassword;
