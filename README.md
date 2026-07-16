# Home Portal

Home Portal is a LAN-first, authenticated inventory for home infrastructure. Its first feature tracks hosts, domains, IP addresses, and service ports; the backend is intentionally organized so additional data sources and modules can be added without coupling them to the web UI.

## Architecture

- `apps/web`: React and Vite browser application.
- `apps/api`: Fastify API, local session authentication, inventory application service, and PostgreSQL adapter.
- `packages/contracts`: shared Zod input schemas and TypeScript response types.
- `apps/api/drizzle`: PostgreSQL schema and versioned SQL migrations.

The browser communicates only with `/api/v1`. PostgreSQL is the initial repository implementation behind `InventoryRepository`; later database/API adapters implement that boundary rather than becoming UI concerns.

## Prerequisites

- Node.js 22 LTS or later, including npm 10 or later.
- A reachable PostgreSQL 16+ instance on the LAN.
- A dedicated database and least-privilege role for Home Portal.

## Local Setup

1. Install Node.js 22 LTS, then run `npm install` from the repository root.
2. Copy `apps/api/.env.example` to `apps/api/.env` and fill in the PostgreSQL connection string, bootstrap admin username, Argon2id hash, and a 32-character cookie secret.
3. Apply `apps/api/drizzle/0000_initial_inventory.sql` to the target database.
4. Start the API with `npm run dev --workspace=@home-portal/api` and the UI with `npm run dev --workspace=@home-portal/web`.
5. Browse to the Vite URL, normally `http://localhost:5173`.

For a production installation, build with `npm run build`; run the API as a non-root `systemd` service bound to loopback, serve `apps/web/dist` through Nginx or Caddy, and proxy `/api` to the API service. Set `COOKIE_SECURE=true` behind HTTPS. Restrict external access to the VPN and do not forward the portal from the public internet.

## Initial API

- `POST /api/v1/auth/login`
- `POST /api/v1/auth/logout`
- `GET /api/v1/inventory/summary`
- `GET` and `POST /api/v1/inventory/hosts`
- `GET /health`