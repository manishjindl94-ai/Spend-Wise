# SpendWise deployment and SQLite migration

## Current state

The production application code now uses MongoDB for users, sessions, expenses, income, budgets, savings goals and their contribution history, recurring schedules, analytics, and reports. `database/spendwise.db` is retained as the read-only migration source. The app will not start until `MONGODB_URI` is configured. A Render Blueprint is provided in `render.yaml`; deployment has not been performed from this workspace.

## 1. Create a MongoDB Atlas database

1. Create an Atlas project and an M0 or larger cluster.
2. In **Database Access**, create a database user with read/write access to the application database. Use a unique password and encode special URI characters.
3. In **Network Access**, allow the hosting provider's outbound IP addresses. For initial setup, use the provider's documented outbound ranges; avoid opening the database to the public internet where possible.
4. Select **Connect → Drivers** and copy the Node.js connection URI. Replace its username, password and database name. Keep this URI private.
5. `connectMongo()` creates the application collections' indexes on startup, including user email, user ownership/date, unique budget period, unique category budget period, and recurring occurrence idempotency indexes.

## 2. Configure local environment

Copy `.env.example` to `.env`, set `MONGODB_URI`, `MONGODB_DB_NAME`, and a random `SESSION_SECRET` of at least 32 characters. Node.js 22 loads `.env` through the `npm start` and migration scripts; process environment values take precedence. `.env` is ignored by Git while `.env.example` is tracked. Set equivalent values in the hosting provider's secret environment settings; never add credentials to source control or frontend variables.

Generate a secret with PowerShell:

```powershell
[Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(48))
```

## 3. Review the SQLite source and backup

The migration script opens SQLite read-only, checks `PRAGMA integrity_check`, counts available tables and records, and never updates or deletes the source. The verified backup created during this upgrade is:

`database/spendwise.pre-mongodb-20261123T000000Z.backup.sqlite`

Verify the source and backup counts before a live migration. Run a dry run first:

```powershell
npm run migrate:dry-run
```

You can pass an alternate explicit source path with `--sqlite <path>`. The dry run does not require MongoDB credentials and does not write to either database.

## 4. Execute and verify migration

Only after reviewing dry-run table counts and configuring an empty, dedicated target database, run:

```powershell
node --env-file-if-exists=.env scripts/migrate-sqlite-to-mongo.js --execute --backup-file database/spendwise.pre-mongodb-20261123T000000Z.backup.sqlite
```

The script checks the backup and source counts, SQLite integrity and foreign keys, and manually validates ownership relationships before writes. It uses stable IDs and insert-only source markers: reruns skip matching records and never overwrite records changed in MongoDB after import. Conflicts are reported rather than overwriting destination records. It prints source counts, migrated counts, destination counts, relationship errors, and migration failures. Do not point this at a database with unrelated application data. Resolve every error and ownership mismatch before changing production traffic. Password hashes are copied as-is; users retain their existing credentials. Existing goal `saved_amount` becomes an opening balance, not a fabricated contribution record. Missing SQLite tables are reported as zero and are not synthesized.

The current SQLite file has users, expenses, budgets, and savings goals. It has no legacy income, category budget, contribution, recurring schedule, or occurrence tables, so there is no historic data from those features in this source to migrate. New feature data begins in MongoDB after cutover.

## 5. Run and test locally

```powershell
npm install
npm --prefix client install
npm run build
npm test
# Optional replica-set integration suite; uses and drops only a generated disposable test database.
$env:MONGODB_TEST_URI = 'mongodb://127.0.0.1:27017/?replicaSet=rs0'
npm test
$env:MONGODB_URI = 'your-private-uri'
$env:MONGODB_DB_NAME = 'spendwise'
$env:SESSION_SECRET = 'your-generated-random-secret'
npm start
```

The API and built React SPA are served from port 3000. `GET /health` returns status 200 only when MongoDB responds to a ping. In development, the existing Vite proxy remains available on port 5173.

## 6. Deploy on Render

1. Push the reviewed source to a private or public Git repository.
2. In Render, create a **Blueprint** from the repository and review `render.yaml` before applying it.
3. Set `MONGODB_URI` in the service environment to the Atlas URI. `MONGODB_DB_NAME` and a generated `SESSION_SECRET` are defined in the blueprint; confirm Render generated the secret.
4. Ensure Atlas network access permits the Render service's outbound traffic.
5. Deploy, then open `/health`. Confirm the React login page loads and logs in over HTTPS. HTTPS cookies use `httpOnly`, `sameSite=lax`, and `secure` in production.
6. Test account login, refresh persistence, logout, and records belonging to separate test accounts before directing users to the service.

The production app serves the React build and the legacy public pages remain available under `/legacy/` (and the original static paths). The frontend calls same-origin relative `/api` routes, so separate-origin CORS configuration is not needed for this deployment.

## Troubleshooting

- **Startup says `MONGODB_URI is required`:** configure the variable in the shell or host environment and restart.
- **Mongo selection timeout / server unavailable:** verify the URI, password encoding, Atlas database user permissions, cluster state, and network allow list.
- **Migration reports duplicate email or unique-index conflicts:** stop and inspect the target database. Do not resolve by deleting existing records; use a clean target or reconcile the collision deliberately.
- **Repeated session logouts:** verify `SESSION_SECRET` is stable across restarts and the Mongo session store can write to the database.
- **Health check fails:** inspect sanitized service logs and Atlas connectivity; the endpoint reports availability only and never includes connection details.
- **UI routes return 404:** ensure the client build completed and `client/dist/index.html` is included in the deployed artifact.

## Cutover status and limits

No Atlas URI, hosting account, or deployment authorization was available in the workspace. Therefore the live migration and Render deployment remain manual steps. The SQLite source and its backup have not been altered. MongoDB CRUD, replica-set transactions, persistent session behavior, and end-to-end production auth require verification against the configured Atlas test database before production cutover.
