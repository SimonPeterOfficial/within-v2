# WithIn — Testing & Verification

## Mandatory gate (run before any review)

```bash
npx tsc --noEmit
npm run lint
npm run build
npm run smoke
```

All four must pass. Do not bypass a failure:
no eslint-disable for a real problem, no try/catch returning fake data,
no commenting out the broken thing.

## What each command guarantees

- `tsc --noEmit` — type contract between services, APIs, and UI is intact.
- `npm run lint` — no unused imports/variables, no obvious React hazards.
- `npm run build` — the app compiles, all routes resolve, server/client
  boundaries are respected, no prerender-time crashes.
- `npm run smoke` — the running server serves expected markers and every
  referenced static asset, catching stale-chunk and route-drift regressions.

## Database-backed tests and migrations

- Database-backed tests require `TEST_DATABASE_URL`. Their shared test setup
  maps that explicit value to `DATABASE_URL` only inside the test process and
  rejects a value that matches `.env.local` or `.env.development.local`.
- Provision and verify a dedicated, disposable, non-production database before
  setting `TEST_DATABASE_URL` locally or as the CI `TEST_DATABASE_URL` secret.
  Test fixtures use per-run identifiers and delete only rows created by that
  test; do not run them against the shared application database. CI skips its
  database migration and integration steps unless the repository variable
  `WITHIN_TEST_DATABASE_VERIFIED` is explicitly set to `true` after that check.
- `drizzle.config.ts` is offline and is used by `npm run db:generate`.
  `npm run db:migrate` uses `drizzle.migrate.config.ts` and requires
  `MIGRATION_DATABASE_URL`; `npm run db:migrate:test` uses
  `drizzle.test.config.ts` and requires `TEST_DATABASE_URL`. Verify the target
  database in its provider console before either migration command; migration
  configs do not read `.env.local`.
- Never use `drizzle-kit push` or a database-wide reset to prepare tests.

### Preparing an isolated PostgreSQL test database

The repository uses Drizzle's PostgreSQL dialect and the Neon serverless
driver. It does not pin a PostgreSQL server version or set an SSL mode. The
migrations use `gen_random_uuid()`; use a PostgreSQL service that supports that
function (a disposable Neon database is closest to the configured application
driver). For a remote database, use the provider-issued connection string and
preserve its TLS settings; do not disable TLS. The repository does not validate
TLS configuration itself.

Create a **new, empty, disposable database** for tests. Use a distinct name
such as `within_auth_test` or an isolated provider branch created without
copying production data. The project has no required database-name convention.
An empty database is strongly recommended: the test migration command applies
pending migrations but does not reset or clean an existing database. The
journal currently contains migrations `0000` through `0010` (eleven migrations).
On an empty database, expect all eleven to be applied, including `0007`,
`0008`, and the idempotent `0010` auth-schema reconciliation.

Before configuring a connection, verify the provider project/instance and
database name in its console. In that database's SQL editor, run this read-only
identity check and confirm the returned database and server version match the
disposable target you intended:

```sql
SELECT current_database() AS database_name,
       current_user AS database_role,
       current_setting('server_version') AS server_version;
```

Do not use a production clone or a database that contains real user data.
The application's URL guard catches a test URL matching known application
database host/name settings, including URLs with different credentials. It
cannot prove provider ownership or detect every alias to the same server, so
the independent provider-console check is required.

Configure only the ignored local `.env.test` file. Open it with:

```powershell
notepad .env.test
```

Add one line using the connection string copied from the verified disposable
database's provider console; do not put it in `.env.local`,
`.env.development.local`, a command argument, or a log:

```dotenv
TEST_DATABASE_URL=<provider-issued PostgreSQL connection string>
```

`.gitignore` excludes `.env*`. Test setup loads `.env.test` only, requires
`TEST_DATABASE_URL`, compares its host and database name with `DATABASE_URL`
and the two existing application env files, and only then maps that explicit
test value to `DATABASE_URL` inside the test process. It never falls back to
`DATABASE_URL`. A distinct URL passing this guard is not proof that its target
is safe.

From PowerShell at the repository root, run these commands in order:

```powershell
npm.cmd run test:auth:unit
npm.cmd run db:check
npm.cmd run db:migrate:test
npm.cmd run test:database
```

Expected results:

- `test:auth:unit` passes the database-free password, session, cookie, and URL
  guard tests. It does not connect to PostgreSQL.
- `db:check` reports `Everything's fine`; this checks local migration metadata
  consistency and does not connect to PostgreSQL.
- `db:migrate:test` connects using only `TEST_DATABASE_URL` and applies all
  pending migrations. On the new empty database, expect migrations `0000` to
  `0010`. This is the first database write; recheck the provider identity
  immediately before running it.
- `test:database` runs the existing database integration tests serially. They
  create fixtures with unique per-run identifiers and clean up rows by their
  own IDs; they do not reset the database or delete all users/content.

Then, in the provider SQL editor for the same database, verify migration
history and the authentication columns:

```sql
SELECT count(*) AS applied_migrations FROM drizzle.__drizzle_migrations;

SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'users'
  AND column_name IN ('clerk_id', 'password_hash', 'password_salt')
ORDER BY column_name;
```

Expect eleven migration records and all three `users` columns with type `text`
and `YES` for `is_nullable`. `db:check` does not inspect the database's applied
state; the SQL checks and successful integration tests provide that evidence.

There is not yet a database-backed local email/password signup/signin lifecycle
test suite. `test:auth:unit` covers password hashing, signed session tokens,
expiry, and Remember Me cookie options; `test:database` includes Clerk identity
integration tests plus content/event tests. Do not describe these as having
verified local signup/signin or session persistence through the application
routes. The test database is prepared for that suite to be added and run.

## Windows Node tooling

- On Windows, `tsx` and Drizzle Kit otherwise call `os.userInfo()` to name a
  temporary folder; some managed shells reject that OS lookup with
  `uv_os_get_passwd returned ENOMEM`. `scripts/windows-node-preload.mjs`
  supplies a Windows-only temporary-folder namespace before those tools start.
  It does not change application authentication, OS settings, or database
  configuration, and is a no-op on non-Windows systems.
- Use the package scripts for these tools so the preload is applied. `db:check`
  validates migration metadata locally without connecting to a database.

## Domain-level checks to add over time

When a new service or mutation is added, extend smoke coverage or cover it
with a focused test for at least:

- owner enforcement (user A cannot read/edit user B's private entity)
- visibility enforcement (private/unlisted/public semantics)
- lifecycle transitions (only legal state changes succeed)
- idempotency (double publish, double save, double-follow)
- bounded reads (limits applied)
- error contract (400/401/404/422/429 where applicable)

## What "tests passed" means in reports

Only claim a check passed if it actually ran in this environment, and
report the exact output summary. Never present unrun tests as passed.
