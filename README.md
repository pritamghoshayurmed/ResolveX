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

## Frontend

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

