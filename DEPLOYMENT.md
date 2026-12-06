# Deployment

Hosted on [Render](https://render.com) on the free plan (region: `oregon`).

| Component | Render service | Type | URL |
| --- | --- | --- | --- |
| API | `inventory-api` | Web service (Docker, `backend/Dockerfile`) | https://inventory-api-wsxh.onrender.com |
| Console + marketing site | `inventory-web` | Web service (Docker, `frontend/Dockerfile`, nginx) | https://inventory-web-4oja.onrender.com |

## Data store

**PostgreSQL** - Neon free tier database `inventorydb`, supplied through `DATABASE_URL` (`?sslmode=require`).
Migrations run on every container start (`backend/start.sh` -> `node dist/db/migrate.js`), so a deploy can never serve code against an old schema.

## Seed data

`npm run seed` was run once against the hosted database:

| Account | Role | Password |
| --- | --- | --- |
| `admin@inventory.local` | admin | `password123` |
| `manager@inventory.local` | manager | `password123` |
| `staff@inventory.local` | staff | `password123` |

Warehouses `WH-MAIN` / `WH-EAST` and product `Widget` (`WIDGET-S/M/L`) are part of the seed.

## How the two containers talk

`frontend/render.conf` replaces the docker-compose nginx config on Render: it proxies `/api/`, `/docs`, `/health` and `/ready` to the public API host and keeps the SPA fallback (`try_files ... /index.html`), so client-side routes such as `/console/stock` survive a hard refresh. The nginx entrypoint hook (`render-conf.sh`) activates that config when `USE_RENDER_CONF=1`; docker-compose keeps the original config untouched.

The proxy resolves the API hostname per request (`resolver` + variable `proxy_pass`), so an API redeploy that changes its address does not require restarting the web container.

## Environment variables (API)

| Key | Value |
| --- | --- |
| `DATABASE_URL` | Neon connection string, `?sslmode=require` |
| `JWT_SECRET` | 48-character secret, `>= 32` chars required |
| `NODE_ENV` | `production` |
| `HOST` | `0.0.0.0` |
| `PORT` | injected by Render |
| `CORS_ORIGIN` | `*` |
| `ACCESS_TOKEN_TTL` | `15m` |
| `REFRESH_TOKEN_TTL_DAYS` | `30` |
| `RATE_LIMIT_MAX` / `RATE_LIMIT_WINDOW` | `300` / `1 minute` |

Both services also carry `autoDeploy: yes` on the default branch.

## Verification

```bash
curl -s https://inventory-api-wsxh.onrender.com/health   # {"status":"ok",...}
curl -s https://inventory-api-wsxh.onrender.com/ready    # {"status":"ready","checks":{"database":"up"}}
curl -s -X POST https://inventory-api-wsxh.onrender.com/api/v1/auth/login \
  -H 'content-type: application/json' \
  -d '{"email":"admin@inventory.local","password":"password123"}'
```

Free instances sleep when idle; the first request afterwards takes 30-60 seconds. The URLs do not expire.
