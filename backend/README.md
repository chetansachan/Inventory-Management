# Inventory Management API

> This is the backend package of the monorepo. Run every `npm` command from `backend/`, and
> `docker compose` from the repository root.

A backend for a company that holds physical goods in several places. It answers what we sell, what
is where right now, who moved it and why, and what needs reordering.

The central design decision: **stock is never a number someone overwrites. It is the sum of
immutable ledger events.** Everything else — transactions, locking, audit, alerts — exists to keep
that ledger correct under concurrent use.

```
Fastify 5 · TypeScript (strict) · PostgreSQL 16 · Kysely · TypeBox · Vitest + Testcontainers
```

## Quick start

```bash
npm install
docker compose up -d postgres     # from the repository root; Postgres 16 on localhost:5434
npm run migrate                   # plain-SQL migrations
npm run seed                      # users for each role, warehouses, catalog, supplier
npm run dev                       # http://localhost:3000, docs at /docs
```

Seeded users (password `password123`):

| email | role |
|---|---|
| `admin@inventory.local` | admin |
| `manager@inventory.local` | manager |
| `staff@inventory.local` | staff |

```bash
curl -s localhost:3000/health
curl -s localhost:3000/ready
```

The container maps to **5434** on the host so it can run beside other local Postgres instances;
change `DATABASE_URL` and the mapping in `docker-compose.yml` if you prefer 5432.

## The demo that matters

`npm run demo` creates its own manager, warehouse and SKU, receives 5 units, then fires ten
concurrent shipments of 1:

```
receive 5 -> 201 (level 5)

10 concurrent shipments of 1 unit, starting from 5 on hand
  201 created      : 5
  409 insufficient : 5
  cached level    : 0
  ledger sum      : 0

ledger rows:
RECEIPT   +5
SHIPMENT  -1   (x5)
```

Stock cannot go negative because two things have to fail, not one:

1. Each shipment is a single `UPDATE ... SET quantity = quantity - $qty WHERE quantity >= $qty`.
   Postgres takes the row lock as part of the update and re-evaluates the guard after any competing
   transaction commits, so the sixth request matches zero rows and returns `409 INSUFFICIENT_STOCK`.
2. Behind that, `CHECK (quantity >= 0)` on `stock_levels` rejects the write at the database level
   even if application code is wrong.

## Architecture

```
HTTP
 -> onRequest (JWT verify)
 -> validation (TypeBox/Ajv)
 -> preHandler (authorize role)
 -> route handler (thin: params in, service out)
 -> service (business rules + transaction boundary)
 -> repository (SQL through Kysely, receives the trx handle)
 -> response serialization (schema strips unknown fields)
 -> error handler (AppError / PG codes -> RFC-7807-ish JSON)
```

- **Routes** declare schemas and call one service function. No SQL, no rules.
- **Services** own the rules and the transaction. They receive `ctx = { actorId, role, requestId, ip }`
  so the audit row is written in the same transaction as the change.
- **Repositories** only speak SQL. They accept `Kysely<DB> | Transaction<DB>`, so the same function
  works inside or outside a transaction.
- **Plugins** (`src/plugins/*`, wrapped with `fastify-plugin`) provide `app.db`,
  `app.withTransaction()`, `app.authenticate`, `app.authorize(role)`, `app.pingDb()`.

`buildApp()` in `src/app.ts` returns an instance without listening, so tests use `app.inject()`.

```
src/
  server.ts / app.ts / config/env.ts
  plugins/       db, auth, request-context, error-handler, security, swagger
  modules/       auth, users, products (products/variants/categories), warehouses,
                 suppliers, stock, purchase-orders, alerts, audit, csv, health
  db/            types.ts (Kysely DB), migrations/*.sql, runner.ts, client.ts
  shared/        errors, schemas, pagination, idempotency, audit, roles, password
  jobs/          outbox dispatcher, reconciliation
test/            unit, integration, concurrency, helpers, global Testcontainer setup
scripts/         seed, demo, reconcile
```

## Database

```
categories ─┐
products ───┴─ product_variants ─┐
warehouses ──────────────────────┴─ stock_movements   (append-only ledger)
                                    stock_levels      (cached projection)
suppliers ─ purchase_orders ─ purchase_order_lines
low_stock_alerts · audit_logs · idempotency_keys · outbox_messages · users · refresh_tokens
```

`stock_movements` is the truth:

| type | delta |
|---|---|
| `RECEIPT` | `> 0` |
| `SHIPMENT` | `< 0` |
| `TRANSFER_OUT` | `< 0` (paired with `TRANSFER_IN` via `transfer_id`) |
| `TRANSFER_IN` | `> 0` |
| `ADJUSTMENT` | any non-zero |

Enforced in the database, not just in TypeScript:

- `CHECK (quantity_delta <> 0)` and sign rules per movement type.
- Transfers must carry a `transfer_id`; nothing else may.
- A trigger raises `42501` on `UPDATE`/`DELETE` of `stock_movements`, and `TRUNCATE` is revoked from
  the app role. Mistakes are fixed with a compensating `ADJUSTMENT`, never by editing history.
- `stock_levels` has `CHECK (quantity >= 0)` and is updated in the same transaction as the insert.
- `stock_ledger_totals` view exposes `SUM(quantity_delta)`; `npm run reconcile` compares it with the
  cached levels and fails if they drifted.

## Concurrency strategy

| Situation | Technique |
|---|---|
| Shipping (hot, contended) | Atomic conditional `UPDATE ... WHERE quantity >= $n` |
| Transfers | Two `SELECT ... FOR UPDATE` in **warehouse-id order**, then paired ledger rows |
| Adjustments | `SELECT ... FOR UPDATE`, compute delta, write `ADJUSTMENT` |
| Receiving | `INSERT ... ON CONFLICT DO UPDATE SET quantity = quantity + excluded.quantity` |
| Editing documents | Optimistic locking with a `version` column (`409 VERSION_CONFLICT`) |
| Client retries | `Idempotency-Key` header + `(actor_id, key)` unique constraint |
| Deadlocks / serialization failures | Consistent lock order + automatic retry on `40P01`/`40001` |

## API

Everything under `/api/v1`, OpenAPI at `/docs`.

```
POST   /auth/login | /auth/refresh | /auth/logout        GET /auth/me

CRUD   /users
CRUD   /categories
CRUD   /products     GET|POST /products/:id/variants     GET|PATCH /variants/:id
CRUD   /warehouses
CRUD   /suppliers

GET    /stock?variantId=&warehouseId=        current levels (with sku, warehouse code, reorder level)
GET    /stock/movements?...                  ledger, keyset-paginated with ?after=<cursor>
POST   /stock/receive | /ship | /transfer    staff+
POST   /stock/adjust                         manager+ (reason required)

CRUD   /purchase-orders
POST   /purchase-orders/:id/submit | /cancel | /receive

GET    /alerts?status=open                   POST /alerts/:id/acknowledge
GET    /audit-logs                           admin
POST   /import/products | /import/stock      multipart, ?dryRun=true
GET    /export/products | /export/stock | /export/movements

GET    /health  /ready  /docs
```

Mutating stock endpoints honour `Idempotency-Key`; a retry replays the original response instead of
double-posting. Keys are scoped per actor, bound to a hash of the payload, and reserved inside the
same transaction as the work.

### Roles

| Action | staff | manager | admin |
|---|---|---|---|
| View catalog, stock, alerts | yes | yes | yes |
| Receive / ship / transfer | yes | yes | yes |
| Adjust stock, acknowledge alerts, manage POs, suppliers, imports/exports | no | yes | yes |
| Users, audit log | no | no | yes |

Access tokens are short-lived JWTs; refresh tokens are random, stored as SHA-256 hashes, rotated on
use, and a replayed token revokes the whole family. Passwords are Argon2id.

### Low-stock alerts

Any movement that leaves a level below the variant's `reorder_level` inserts an alert and a row in
`outbox_messages` **in the same transaction**. A partial unique index
(`WHERE status = 'open'`) collapses concurrent duplicates. Alerts auto-resolve when stock recovers.
`npm run worker` drains the outbox with `FOR UPDATE SKIP LOCKED`, logging or POSTing to
`LOW_STOCK_WEBHOOK_URL`.

### CSV

Imports stream through `csv-parse`, validate every row with `Value.Check`, and run all-or-nothing in
one transaction. `?dryRun=true` writes and rolls back, returning a per-row report. Stock imports
create `RECEIPT` movements, so opening balances also enter through the ledger. Exports page through
the database and stream through `csv-stringify`, keeping memory flat.

## Tests

```bash
npm test          # starts a Postgres 16 Testcontainer, migrates, runs everything
```

53 tests across:

- **concurrency**: ten parallel shipments against stock of five -> exactly five `201`, five `409`,
  level `0`, ledger sum `0`; heavier contention; opposite-direction transfers never deadlock.
- **ledger integrity**: `UPDATE`/`DELETE` on the ledger rejected, negative levels and wrong-signed
  movements rejected by `CHECK`, reconciliation view in sync.
- **integration**: auth and refresh rotation, RBAC, stock workflows, alerts, idempotency,
  purchase-order lifecycle with over-receipt and optimistic locking, CSV import/export.
- **unit**: PO status derivation, keyset cursors, role hierarchy, error mapping.

## Operations

- Env is validated at startup by TypeBox + `env-schema` (fail fast). See `.env.example`.
- `npm run build` compiles to `dist/` and copies migrations; `node dist/server.js` serves it.
- `docker compose up` runs Postgres and the API (migrations run on boot).
- Graceful shutdown on `SIGTERM`/`SIGINT` waits for in-flight transactions (`app.close()`).
- Pino logs with request ids; `authorization` and credential fields are redacted.
- `/health` is liveness, `/ready` checks the database. `@fastify/under-pressure` monitors the process.
- `npm run reconcile` reports any divergence between cached levels and the ledger.
- GitHub Actions runs lint, typecheck, tests (with Docker for Testcontainers) and build.

## Notes on choices

- **Kysely, not an ORM**: `FOR UPDATE`, `ON CONFLICT ... DO UPDATE SET quantity = quantity + n` and
  partial-index conflict targets stay visible, which is the whole point here.
- **Plain SQL migrations** so `CHECK` constraints, triggers, partial indexes and revokes are written
  by hand rather than generated.
- **Keyset pagination** for the two append-only tables (`stock_movements`, `audit_logs`); offset
  pagination is used for small, editable catalog lists.
- **Outbox table + `SKIP LOCKED` worker** instead of a queue library. Same transactional guarantee,
  no extra dependency; `pg-boss` can be dropped in behind the same `outbox_messages` rows.
- **Money in integer cents**, never floats.
