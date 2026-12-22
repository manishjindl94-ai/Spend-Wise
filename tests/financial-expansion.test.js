const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const Database = require('better-sqlite3');
const { calculateSummary } = require('../lib/dashboardSummary');
const { validDate, amountValue } = require('../lib/validation');
const { validateGoal, validateContribution } = require('../routes/goals');
const { validate: validateExpense, CATEGORIES: EXPENSE_ROUTE_CATEGORIES } = require('../routes/expenses');
const { validBody: validateCategoryBudget } = require('../routes/categoryBudgets');
const { validate: validateSchedule } = require('../routes/recurring');
const { validatePassword } = require('../routes/auth');
const { SUPPORTED_CURRENCIES, validatePreferredCurrency } = require('../routes/settings');
const reports = require('../routes/reports');
const { nextDate } = require('../services/recurringProcessor');
const { buildPdfReport, formatMoney } = require('../services/pdfReport');

test('dashboard calculations return finite totals for missing, positive and negative cash flow', () => {
  assert.deepEqual(calculateSummary({ month: 1, year: 2025 }), { month: 1, year: 2025, income: 0, spent: 0, budget: 0, remaining: 0, net: 0, savingsRate: null, percent: 0, count: 0 });
  assert.equal(calculateSummary({ income: 1200, spent: 300, budget: 500, count: 2 }).net, 900);
  assert.equal(calculateSummary({ income: 1200, spent: 300, budget: 500, count: 2 }).remaining, 200);
  assert.equal(calculateSummary({ income: 1200, spent: 300, budget: 500, count: 2 }).savingsRate, 75);
  const overspent = calculateSummary({ income: 1200, spent: 650, budget: 500, count: 4 });
  assert.equal(overspent.remaining, -150);
  const negative = calculateSummary({ income: 100, spent: 250 });
  assert.equal(negative.net, -150);
  assert.equal(negative.savingsRate, -150);
  for (const value of [negative.income, negative.spent, negative.remaining, negative.net, negative.savingsRate]) assert.ok(Number.isFinite(value));
  assert.equal(calculateSummary({ income: Infinity, spent: NaN, budget: undefined }).income, 0);
  assert.equal(calculateSummary({ income: Infinity, spent: NaN, budget: undefined }).remaining, 0);
});

test('validation covers dates, amounts, savings opening balance and withdrawals', () => {
  assert.equal(validDate('2024-02-29'), true);
  assert.equal(validDate('2025-02-29'), false);
  assert.equal(amountValue('Infinity'), null);
  assert.equal(validateGoal({ title:'Emergency fund', target_amount:100, saved_amount:45 }, { allowSaved:true }).value.openingBalance, 45);
  assert.ok(validateGoal({ title:'Emergency fund', target_amount:100, saved_amount:101 }, { allowSaved:true }).error);
  assert.ok(validateContribution({ type:'withdrawal', amount:10, date:'2024-02-30' }).error);
  assert.equal(validateContribution({ type:'contribution', amount:10, date:'2024-02-29' }).value.amount, 10);
  assert.ok(validateExpense({ title:'Bad', amount:-1, category:'Food', date:'2025-01-01' }).error);
});

test('registration password validation enforces bcrypt UTF-8 byte length', () => {
  assert.equal(validatePassword('password'), null);
  assert.equal(validatePassword('x'.repeat(72)), null);
  assert.match(validatePassword('x'.repeat(73)), /72 bytes.*UTF-8/);
  assert.equal(validatePassword('😀'.repeat(18)), null);
  assert.match(validatePassword('😀'.repeat(19)), /72 bytes.*UTF-8/);
  assert.match(validatePassword('short'), /at least 8 characters/);
});

test('currency preference accepts only supported ISO currencies', async () => {
  assert.deepEqual(SUPPORTED_CURRENCIES, ['USD', 'INR', 'EUR', 'GBP', 'AED', 'JPY', 'CAD', 'AUD']);
  for (const currency of SUPPORTED_CURRENCIES) assert.equal(validatePreferredCurrency(currency), currency);
  for (const value of ['usd', 'NZD', '', null, undefined]) assert.equal(validatePreferredCurrency(value), null);
  const formatMod = await import('../client/src/lib/format.js');
  try {
    for (const currency of SUPPORTED_CURRENCIES) {
      formatMod.setCurrency(currency);
      assert.equal(formatMod.CURRENCY, currency);
      assert.equal(typeof formatMod.money(1234.56), 'string');
    }
    formatMod.setCurrency('JPY');
    assert.equal(formatMod.money(1234.56), '¥1,235');
    formatMod.setCurrency('INR');
    assert.equal(formatMod.money(1234.56), '₹1,234.56');
    formatMod.setCurrency('unsupported');
    assert.equal(formatMod.CURRENCY, 'USD');
  } finally {
    formatMod.setCurrency('USD');
  }
});

test('report date range and CSV escape cover quoting, commas and spreadsheet formulas', () => {
  assert.deepEqual(reports.range({ year:'2024' }), { from:'2024-01-01', to:'2024-12-31' });
  assert.deepEqual(reports.range({ from:'2024-02-01', to:'2024-02-29' }), { from:'2024-02-01', to:'2024-02-29' });
  assert.equal(reports.range({ from:'2024-02-30', to:'2024-03-01' }), null);
  const encoded = reports.csv([{title:'Lunch, "team"\nline2',description:'=1+1'}], ['title','description']);
  assert.equal(encoded, '"title","description"\r\n"Lunch, ""team""\nline2","\'=1+1"');
  assert.equal(reports.csvCell('-125.50'), '"-125.50"');
  assert.equal(reports.csvCell(-125.5), '"-125.5"');
  assert.equal(reports.csvCell('-cmd'), '"\'-cmd"');
  assert.equal(reports.csvDate('2025-03-01T12:30:00.000Z'), '2025-03-01');
  assert.equal(reports.csvDate(new Date('2025-03-01T00:00:00.000Z')), '2025-03-01');
  assert.equal(reports.MAX_CSV_ROWS, 25000);
  assert.equal(reports.MAX_PDF_TRANSACTIONS, 10000);
});

test('PDF currency labels use currency codes and currency-specific precision', () => {
  assert.equal(formatMoney(1234.56, 'USD'), 'USD 1,234.56');
  assert.equal(formatMoney(1234.56, 'JPY'), 'JPY 1,235');
  assert.equal(formatMoney(1234.56, 'AED'), 'AED 1,234.56');
});

test('expense categories and formatters exclude income categories and guard invalid numbers', async () => {
  const categoriesMod = await import('../client/src/data/categories.js');
  const formatMod = await import('../client/src/lib/format.js');
  assert.deepEqual(categoriesMod.EXPENSE_CATEGORIES, EXPENSE_ROUTE_CATEGORIES);
  for (const incomeCat of categoriesMod.INCOME_ONLY_CATEGORIES) {
    assert.equal(categoriesMod.EXPENSE_CATEGORIES.includes(incomeCat), false);
    assert.ok(validateExpense({ title: 'Test', amount: 10, category: incomeCat, date: '2025-01-01' }).error);
    assert.ok(validateCategoryBudget({ category: incomeCat, month: 1, year: 2025, amount: 100 }).error);
  }
  assert.equal(categoriesMod.normalizeExpenseCategory('Salary'), 'Other');
  assert.equal(categoriesMod.normalizeExpenseCategory('Food'), 'Food');
  assert.equal(formatMod.money(undefined), '$0.00');
  assert.equal(formatMod.money(NaN), '$0.00');
  assert.equal(formatMod.signedMoney(-42.5), '−$42.50');
  assert.equal(formatMod.percent(null), '0%');
});

test('local environment setup uses Node 22 native env-file loading', (t) => {
  const directory=fs.mkdtempSync(path.join(os.tmpdir(),'spendwise-env-'));
  t.after(()=>fs.rmSync(directory,{recursive:true,force:true}));
  const envPath=path.join(directory,'.env');
  fs.writeFileSync(envPath,'SPENDWISE_ENV_PROBE=loaded\n');
  const result=spawnSync(process.execPath,[`--env-file-if-exists=${envPath}`,'-e','process.stdout.write(process.env.SPENDWISE_ENV_PROBE||"missing")'],{encoding:'utf8'});
  assert.equal(result.status,0,result.stderr);
  assert.equal(result.stdout,'loaded');
});

test('PDF reports generate valid multi-page output for large transaction lists', async () => {
  const expenses=Array.from({length:350},(_,i)=>({date:`2025-${String(Math.floor(i/28)%12+1).padStart(2,'0')}-${String(i%28+1).padStart(2,'0')}`,title:`Expense ${i}`,category:'Food',amount:12.34}));
  const buffer=await buildPdfReport({period:{from:'2025-01-01',to:'2025-12-31'},expenses,incomes:[],budget:1200,categories:[{_id:'Food',amount:expenses.length*12.34}],goals:[]});
  assert.equal(buffer.subarray(0,5).toString(),'%PDF-');
  assert.ok(buffer.length>10_000);
  assert.ok((buffer.toString('latin1').match(/\/Type \/Page\b/g)||[]).length>1);
});

test('recurring schedule validation and calendar advancement preserve month-end dates', () => {
  assert.ok(validateSchedule({ type:'expense', title:'Rent', amount:10, category:'Other', frequency:'fortnightly', start_date:'2024-01-01' }).error);
  const schedule={frequency:'monthly',anchor_day:31,anchorDay:31};
  assert.equal(nextDate(schedule,'2024-01-31'),'2024-02-29');
  assert.equal(nextDate(schedule,'2024-02-29'),'2024-03-31');
});

test('SQLite migration dry-run is read-only and reports source counts', (t) => {
  const directory=fs.mkdtempSync(path.join(os.tmpdir(),'spendwise-migration-'));
  t.after(()=>fs.rmSync(directory,{recursive:true,force:true}));
  const sourcePath=path.join(directory,'source.sqlite');
  const backupPath=path.join(directory,'backup.sqlite');
  const db=new Database(sourcePath);
  db.exec(`CREATE TABLE users(id INTEGER PRIMARY KEY,name TEXT,email TEXT,password TEXT,created_at TEXT);
    CREATE TABLE expenses(id INTEGER PRIMARY KEY,user_id INTEGER,title TEXT,amount REAL,category TEXT,date TEXT,description TEXT,created_at TEXT);
    INSERT INTO users VALUES(1,'Fixture','fixture@example.test','preserved-hash','2024-01-01 00:00:00');
    INSERT INTO expenses VALUES(1,1,'Fixture expense',12,'Food','2024-01-02',NULL,'2024-01-02 00:00:00');`);
  db.close();
  fs.copyFileSync(sourcePath,backupPath);
  const before=fs.readFileSync(sourcePath);
  const result=spawnSync(process.execPath,['scripts/migrate-sqlite-to-mongo.js','--dry-run','--sqlite',sourcePath,'--backup-file',backupPath],{cwd:path.resolve(__dirname,'..'),encoding:'utf8'});
  assert.equal(result.status,0,result.stderr);
  assert.match(result.stdout,/"users": 1/);
  assert.match(result.stdout,/"expenses": 1/);
  assert.match(result.stdout,/Dry run only/);
  assert.match(result.stdout,/"countsMatch": true/);
  assert.deepEqual(fs.readFileSync(sourcePath),before);
});
