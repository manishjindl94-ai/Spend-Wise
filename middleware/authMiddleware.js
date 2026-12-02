const { getDb, objectId } = require('../database/mongo');

async function requireAuth(req, res, next) {
  try {
    const id = objectId(req.session?.userId);
    if (!id || !await getDb().collection('users').findOne({ _id: id }, { projection: { _id: 1 } })) {
      return res.status(401).json({ error: 'Please log in to continue.' });
    }
    next();
  } catch (error) { next(error); }
}

function requirePage(req, res, next) {
  if (req.session?.userId) return next();
  res.redirect('/login.html');
}

module.exports = { requireAuth, requirePage };
