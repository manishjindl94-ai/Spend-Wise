const db = require('../database/db');

// Protects API routes: the session must belong to a user that still exists.
function requireAuth(req, res, next) {
  const userId = req.session && req.session.userId;
  if (!userId || !db.prepare('SELECT 1 FROM users WHERE id = ?').get(userId)) {
    return res.status(401).json({ error: 'Please log in to continue.' });
  }
  next();
}

// Protects HTML pages: redirects to the login page instead of returning JSON.
function requirePage(req, res, next) {
  if (req.session && req.session.userId) return next();
  res.redirect('/login.html');
}

module.exports = { requireAuth, requirePage };
