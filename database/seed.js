// Creates a demo account with realistic sample data.
// Runs automatically on first start (empty database) or manually: npm run seed
const bcrypt = require('bcrypt');

const DEMO = { name: 'Alex Morgan', email: 'demo@spendwise.com', password: 'demo1234' };

const TEMPLATE = [
  ['Weekly groceries', 'Food', 85, 'Fresh produce and pantry basics'],
  ['Campus cafe lunch', 'Food', 42, null],
  ['Pizza night with friends', 'Food', 28, null],
  ['Monthly bus pass', 'Transportation', 40, null],
  ['Ride home', 'Transportation', 18, 'Late lab session'],
  ['Course textbook', 'Education', 95, 'Used copy from the bookstore'],
  ['Notebooks and pens', 'Education', 16, null],
  ['Streaming subscription', 'Entertainment', 12, 'Student plan'],
  ['Movie tickets', 'Entertainment', 22, null],
  ['Hoodie', 'Shopping', 55, 'Campus store sale'],
  ['Pharmacy', 'Healthcare', 24, 'Cold medicine'],
  ['Phone top-up', 'Other', 20, null],
];

const pad = (n) => String(n).padStart(2, '0');

function seedDemo(db) {
  const hash = bcrypt.hashSync(DEMO.password, 10);
  const { lastInsertRowid: userId } = db
    .prepare('INSERT INTO users (name, email, password) VALUES (?, ?, ?)')
    .run(DEMO.name, DEMO.email, hash);

  const insertExpense = db.prepare(
    'INSERT INTO expenses (user_id, title, amount, category, date, description) VALUES (?, ?, ?, ?, ?, ?)'
  );
  const insertBudget = db.prepare(
    'INSERT INTO budgets (user_id, month, year, amount) VALUES (?, ?, ?, ?)'
  );
  const now = new Date();

  db.transaction(() => {
    for (let back = 5; back >= 0; back--) {
      const d = new Date(now.getFullYear(), now.getMonth() - back, 1);
      const y = d.getFullYear();
      const m = d.getMonth() + 1;
      TEMPLATE.forEach(([title, category, base, desc], i) => {
        const day = ((i * 7 + back * 3) % 27) + 1;
        if (back === 0 && day > now.getDate()) return; // no future dates
        const amount = Math.round(base * (0.9 + ((i + back) % 5) * 0.06) * 100) / 100;
        insertExpense.run(userId, title, amount, category, `${y}-${pad(m)}-${pad(day)}`, desc);
      });
      insertBudget.run(userId, m, y, 500);
    }
  })();
  return userId;
}

function seedIfEmpty(db) {
  const { n } = db.prepare('SELECT COUNT(*) AS n FROM users').get();
  if (n === 0) {
    seedDemo(db);
    console.log(`Demo account created: ${DEMO.email} / ${DEMO.password}`);
  }
}

if (require.main === module) {
  const db = require('./db');
  if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(DEMO.email)) {
    console.log('Demo account already exists.');
  } else {
    seedDemo(db);
    console.log(`Demo account created: ${DEMO.email} / ${DEMO.password}`);
  }
}

module.exports = { seedIfEmpty };
