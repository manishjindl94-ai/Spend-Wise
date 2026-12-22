const path = require('path');
const express = require('express');
const session = require('express-session');
const { MongoStore } = require('connect-mongo');
const rateLimit = require('express-rate-limit');
const { connectMongo, getClient, closeMongo } = require('./database/mongo');
const { requireAuth } = require('./middleware/authMiddleware');
const { processDueSchedules } = require('./services/recurringProcessor');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const production = process.env.NODE_ENV === 'production';
const PUBLIC = path.join(__dirname, 'public');
const DIST = path.join(__dirname, 'client', 'dist');
let server;
let recurringProcessorTimer;
let sessionInstalled = false;
let routesInstalled = false;
app.disable('x-powered-by');
app.set('trust proxy', production ? 1 : false);
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});
app.use(express.json({ limit: '50kb' }));
function installSession() { app.use(session({
  name: 'spendwise.sid',
  secret: process.env.SESSION_SECRET || (!production ? 'development-only-change-this-session-secret' : undefined),
  resave: false, saveUninitialized: false,
  store: MongoStore.create({ clientPromise: Promise.resolve(getClient()), dbName: process.env.MONGODB_DB_NAME, collectionName: 'sessions', ttl: 7 * 24 * 60 * 60 }),
  cookie: { httpOnly: true, sameSite: 'lax', secure: production, maxAge: 7 * 24 * 60 * 60 * 1000 },
})); }
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: 'draft-8', legacyHeaders: false, message: { error: 'Too many authentication attempts. Try again later.' } });
app.get('/health', async (req, res) => {
  try { await require('./database/mongo').getDb().command({ ping: 1 }); res.json({ status: 'ok' }); }
  catch { res.status(503).json({ status: 'unavailable' }); }
});
function installRoutes() {
  app.use('/api/auth/login', authLimiter);
  app.use('/api/auth/register', authLimiter);
  app.use('/api/auth', require('./routes/auth'));
  app.use('/api/settings', requireAuth, require('./routes/settings'));
  app.use('/api/expenses', requireAuth, require('./routes/expenses'));
  app.use('/api/budget', requireAuth, require('./routes/budget'));
  app.use('/api/dashboard', requireAuth, require('./routes/dashboard'));
  app.use('/api/goals', requireAuth, require('./routes/goals'));
  app.use('/api/income', requireAuth, require('./routes/income'));
  app.use('/api/category-budgets', requireAuth, require('./routes/categoryBudgets'));
  app.use('/api/recurring', requireAuth, require('./routes/recurring'));
  app.use('/api/analytics', requireAuth, require('./routes/analytics'));
  app.use('/api/reports', requireAuth, require('./routes/reports'));
  app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));
  app.use(express.static(DIST, { index: false }));
  app.get(['/login.html', '/register.html'], (req, res, next) => req.session.userId ? res.redirect('/') : next());
  app.use('/legacy', express.static(PUBLIC, { index: false }));
  app.use(express.static(PUBLIC, { index: false }));
  app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/')) return next();
  res.sendFile(path.join(DIST, 'index.html'), (error) => { if (error) next(); });
  });
  app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON.' });
  if (res.headersSent) return next(err);
  console.error('Request failed:', err.message);
  res.status(500).json({ error: 'Something went wrong on the server.' });
  });
}

async function start({ port = PORT, background = true } = {}) {
  if (production && (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32)) throw new Error('Set a SESSION_SECRET of at least 32 characters in production.');
  await connectMongo();
  if (!sessionInstalled) { installSession(); sessionInstalled = true; }
  if (!routesInstalled) { installRoutes(); routesInstalled = true; }
  if (background) {
    await processDueSchedules();
    recurringProcessorTimer = setInterval(() => processDueSchedules().catch((error) => console.error('Recurring processing failed:', error.message)), 60_000);
    recurringProcessorTimer.unref();
  }
  server = await new Promise((resolve, reject) => {
    const listener = app.listen(port, () => resolve(listener));
    listener.once('error', reject);
  });
  return server;
}
async function stop({ closeDatabase = true } = {}) {
  clearInterval(recurringProcessorTimer);
  if (server) await new Promise((resolve) => server.close(resolve));
  server = undefined;
  if (closeDatabase) await closeMongo();
}
async function shutdown(signal) {
  console.log(`${signal}: shutting down`);
  await stop();
  process.exit(0);
}
if (require.main === module) {
  start().catch((error) => { console.error('Startup failed:', error.message); process.exitCode = 1; });
  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));
}
module.exports = { app, start, stop };
