# Inventory Management

**Live:** <https://inventory-web-4oja.onrender.com> · **API:** <https://inventory-api-wsxh.onrender.com>

Hosted on Render's free tier - the first request after the service has been idle takes about 30 seconds to wake.


A ledger-native inventory system: stock is the sum of immutable movements, not a number someone
overwrites. Two deployables share one design language and one API contract.

```
backend/    Fastify 5 · PostgreSQL 16 · Kysely · TypeBox · Vitest + Testcontainers
frontend/   React 19 · TypeScript · TanStack Router + Query · Tailwind v4 · GSAP
```

- **Backend** — the API, schema-first TypeBox routes, append-only ledger, concurrency guards,
  audit log, alerts, purchase orders, CSV import/export. See [backend/README.md](./backend/README.md).
- **Frontend** — the marketing site (hero, pinned ledger story, concurrency demo) and the operations
  console that consumes the generated OpenAPI types. The applied design system is documented in
  [frontend/DESIGN.md](./frontend/DESIGN.md); see [frontend/README.md](./frontend/README.md).

## Quick start

```bash
# 1. database
docker compose up -d postgres         # Postgres 16 on localhost:5434

# 2. backend
cd backend
npm install
npm run migrate
npm run seed
npm run dev                           # http://localhost:3000, docs at /docs

# 3. frontend (second terminal)
cd frontend
npm install
npm run dev                           # http://localhost:5173 (or the next free port)
```

Seeded users, password `password123`:

| email | role | can do |
|---|---|---|
| `staff@inventory.local` | staff | view stock, receive / ship / transfer |
| `manager@inventory.local` | manager | + adjust, catalog, POs, suppliers, CSV |
| `admin@inventory.local` | admin | + users and audit log |

The frontend dev server proxies `/api`, `/docs`, `/health` and `/ready` to `localhost:3000`, so no
API URL configuration is needed locally.

## Docker Compose

`docker compose up --build` starts three services:

| service | port | notes |
|---|---|---|
| `postgres` | 5434 | database |
| `api` | 3000 | runs migrations on boot |
| `web` | 8080 | nginx, proxies `/api` and `/docs` to the API |

## Verification

```bash
cd backend  && npm run lint && npm run typecheck && npm test && npm run build
cd frontend && npm run lint && npm run lint:tokens && npm run typecheck && npm test && npm run build
```

- 53 backend tests, including the concurrency proof: ten parallel shipments against stock of five
  produce exactly five `201`s, five `409`s, a level of `0` and a ledger sum of `0`.
- 10 frontend tests covering formatting, Button states and the rendered app shell.
- The frontend API types are generated from the running API:
  `cd frontend && npm run gen:api` (OpenAPI → `src/lib/api/schema.d.ts`).

## Repository layout

```
.github/workflows/ci.yml     backend + frontend jobs
docker-compose.yml           postgres, api, web
backend/                     API, migrations, tests, seed/demo/reconcile scripts
frontend/                    marketing site + console, token-driven design system
```
