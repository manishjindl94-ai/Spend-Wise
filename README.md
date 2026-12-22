# SpendWise

SpendWise is a personal finance app with a React + Vite interface and an Express API. Authentication uses bcrypt and HTTP-only session cookies. MongoDB is the application database; SQLite is retained as a read-only migration source. Use Node.js 22 or newer; `npm start` reads a local `.env` file while production process environment variables take precedence.

## Run locally

Copy the tracked `.env.example` to `.env`, configure `MONGODB_URI`, `MONGODB_DB_NAME`, and `SESSION_SECRET` as described in [DEPLOYMENT.md](DEPLOYMENT.md), then run:

```powershell
npm install
npm --prefix client install
npm run build
npm start
```

The production server serves the built React app and API on port 3000. During frontend development, run `npm --prefix client run dev` on port 5173; Vite proxies `/api` to port 3000.

## Features

- Session-based registration, login, logout, and refresh persistence
- Dashboard, budgets, category budgets, and analytics
- Unified Transactions page with All, Expenses, and Income filters
- User-configurable multi-currency display preferences that persist across login and refresh. Changing currency relabels amounts without converting their numerical values.
- MongoDB-backed persistence for financial data and account preferences
- Recurring income and expense schedules with idempotent occurrence processing
- Savings goals with opening balances, contributions, withdrawals, and record history
- Account-scoped CSV exports and PDF financial reports
- MongoDB health endpoint at `/health`
- Legacy public frontend retained at `/legacy/`

## Tests and migration

```powershell
npm test
npm run migrate:dry-run
```

The MongoDB integration suite runs only when `MONGODB_TEST_URI` is set to a disposable replica-set database URI. It creates and drops a uniquely named `spendwise_test_*` database and checks sessions, user isolation, CRUD, balances, analytics, reports, and recurring occurrence idempotency. Never set this variable to a database containing user or production records. Without it, Node reports the MongoDB integration test as skipped; pure validation, calculations, PDF/CSV, SQLite dry-run, and environment-loader tests still run locally.

The migration command inspects SQLite without writing to it. The live migration is separately gated behind `--execute` and requires a verified backup plus a configured MongoDB URI. Review [DEPLOYMENT.md](DEPLOYMENT.md) before running it or deploying.

The legacy SQLite demo-seeding utility has been removed. SQLite is retained only as a migration source; tests use isolated fixtures.
