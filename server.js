const path = require('path');
const crypto = require('crypto');
const express = require('express');
const session = require('express-session');

const db = require('./database/db');
require('./database/seed').seedIfEmpty(db);
const { requireAuth, requirePage } = require('./middleware/authMiddleware');

const app = express();
const PORT = process.env.PORT || 3000;
const PUBLIC = path.join(__dirname, 'public');

app.disable('x-powered-by');
app.use(express.json({ limit: '50kb' }));
app.use(session({
  name: 'spendwise.sid',
  // Set SESSION_SECRET in your environment for a stable secret; otherwise a random one is generated at startup.
  secret: process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex'),
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', maxAge: 7 * 24 * 60 * 60 * 1000 },
}));

// API
app.use('/api/auth', require('./routes/auth'));
app.use('/api/expenses', requireAuth, require('./routes/expenses'));
app.use('/api/budget', requireAuth, require('./routes/budget'));
app.use('/api/dashboard', requireAuth, require('./routes/dashboard'));
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));

// Pages: the app is only served to logged-in users; auth pages redirect logged-in users to the app.
app.get(['/', '/index.html'], requirePage, (req, res) => res.sendFile(path.join(PUBLIC, 'index.html')));
app.get(['/login.html', '/register.html'], (req, res, next) =>
  req.session.userId ? res.redirect('/') : next());
app.use(express.static(PUBLIC, { index: false }));

// Error handler
app.use((err, req, res, next) => {
  console.error(err);
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON.' });
  res.status(500).json({ error: 'Something went wrong on the server.' });
});

app.listen(PORT, () => console.log(`SpendWise running at http://localhost:${PORT}`));
