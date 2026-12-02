const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const projectRoot = path.resolve(__dirname, '..');

test('legacy login has no demo credential prompt or autofill and demo seeder is absent', () => {
  const login = fs.readFileSync(path.join(projectRoot, 'public/login.html'), 'utf8');
  const authScript = fs.readFileSync(path.join(projectRoot, 'public/js/auth.js'), 'utf8');
  assert.doesNotMatch(login, /demo@spendwise\.com|demo1234|fill-demo|Use the demo account/i);
  assert.doesNotMatch(authScript, /demo@spendwise\.com|demo1234|fill-demo/i);
  assert.equal(fs.existsSync(path.join(projectRoot, 'database/seed.js')), false);
});

test('failed server logout does not clear local auth state', async () => {
  const { logoutWithConfirmation } = await import('../client/src/lib/authSession.js');
  let cleared = false;
  await assert.rejects(
    logoutWithConfirmation(async () => { throw new Error('Network unavailable'); }, () => { cleared = true; }),
    /Network unavailable/,
  );
  assert.equal(cleared, false);
});

test('successful server logout clears local auth state', async () => {
  const { logoutWithConfirmation } = await import('../client/src/lib/authSession.js');
  let cleared = false;
  await logoutWithConfirmation(async () => ({ ok: true }), () => { cleared = true; });
  assert.equal(cleared, true);
});
