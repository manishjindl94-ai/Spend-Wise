# SpendWise – Student Expense Tracker

A full-stack expense tracker: register, log in, track expenses by category, set a monthly budget, and view charts.

**Stack:** HTML/CSS/vanilla JS · Node.js + Express · SQLite (better-sqlite3) · express-session + bcrypt · Chart.js · Lucide icons

## Run it

Requires [Node.js](https://nodejs.org) 18 or newer.

```bash
npm install
npm start
```

Open **http://localhost:3000**

## Demo account

On the first start (empty database) a demo account with six months of sample expenses is created automatically:

- Email: `demo@spendwise.com`
- Password: `demo1234`

You can also register your own account. To re-create the demo account manually, run `npm run seed`.
To start fresh, stop the server and delete `database/spendwise.db*`.

## Features

- Register / log in / log out (bcrypt hashing, session cookies)
- Dashboard: month total, budget, remaining, transaction count, recent transactions, category doughnut chart, 6-month trend chart
- Add, edit, delete expenses; filter by category
- Monthly budget with a warning at 80% and an over-budget alert
- Profile page; each user only sees their own data

## Project structure

```
public/        HTML, CSS, browser JS
database/      db.js (schema, auto-created) and seed.js (demo data)
routes/        auth, expenses, budget, dashboard API routes
middleware/    authMiddleware.js
server.js      Express app
```

## API summary

| Method | Route | Purpose |
|---|---|---|
| POST | /api/auth/register, /api/auth/login, /api/auth/logout | Authentication |
| GET | /api/auth/me | Current user |
| GET/POST | /api/expenses | List (optional `?category=`) / create |
| PUT/DELETE | /api/expenses/:id | Update / delete |
| GET/PUT | /api/budget | Get / set a month's budget |
| GET | /api/dashboard | All dashboard statistics |

## Configuration (optional)

- `PORT` – default 3000
- `SESSION_SECRET` – a fixed secret for session cookies (random each start if unset)
- Currency: change `CURRENCY` at the top of `public/js/app.js`

## Notes

Sessions are stored in memory, so you are logged out when the server restarts. That is fine for a local project.
