# ResolveX

Multi-tenant B2B AI customer-support platform.

## Structure

```
ResolveX/
├── backend/               Java 25 / Spring Boot microservices (see backend/README.md)
└── frontend/              React + TypeScript + Vite app
    ├── src/
    ├── public/
    ├── index.html
    ├── package.json
    ├── tsconfig.json
    └── vite.config.ts
```

## Run everything in Docker

```bash
cd backend
docker compose up -d --build     # Postgres, Kafka, gateway, all services and the dashboard
```

Open http://localhost:5173 and sign in as demo@resolvex.ai / demo1234 (the `seed-demo` container creates
it once the gateway is up). The dashboard is a production build served by nginx, which proxies `/v1` and
`/widget.js` to the gateway; rebuild with `docker compose up -d --build frontend` after frontend changes,
or stop it (`docker compose stop frontend`) and use `npm run dev` below for hot reload.

## Frontend (dev server)

Requires Node.js 20.19+ or 22.12+ (Vite 8).

```bash
cd frontend
npm install
npm run dev          # http://localhost:5173, proxies /v1 to the gateway on :8000
npm run seed:demo    # once: creates demo@resolvex.ai / demo1234 (shown on the dev login page)
```

The app talks to the real backend (start it first, below). Set `VITE_API_BASE_URL` for a deployed API
(see `frontend/.env.example`). Still on static sample data: Tickets, Integrations, parts of Settings,
and Topbar notifications.

## Backend

```bash
cd backend
docker compose up -d --build     # Postgres, Kafka, gateway (:8000) and all services
# If a parallel build fails with "Temporary failure in name resolution", build one image at a time:
#   for s in $(docker compose config --services); do docker compose build $s; done && docker compose up -d
```

See [backend/README.md](backend/README.md) for architecture, configuration and the API map.

