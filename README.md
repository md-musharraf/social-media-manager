# social-media-manager

Multi-tenant Autonomous Social Media Management System (**Personal + Agency + SaaS**).

## Status

- **Wave 1 — Foundation & Multi-Tenant Core:** Monorepo (`pnpm` workspaces), strict secret-isolation `.gitignore`, Docker Compose infra template (`postgres`, `redis`, `minio`), `@smms/shared` (AES-256-GCM vault, Zod schemas, Hinglish/Indic-aware pre-flight checks, safe-zone specs), `@smms/db` (11-table multi-tenant Drizzle PostgreSQL schema, SQL migration, RBAC/tenant isolation guards).
- **Wave 2 — Platform Adapter Engine (9 Tier 1 Free Official APIs):** `@smms/platforms` unified adapter registry with `dryRun` mode, SSRF-safe HTTPS guards, secret redaction, partial-failure double-post guard, and adapters for:
  - Bluesky (AT Protocol)
  - Mastodon (ActivityPub)
  - Telegram (Bot API)
  - Discord (Webhooks)
  - YouTube & Shorts (Data API v3)
  - Dev.to
  - Hashnode (GraphQL)
  - WordPress (REST API)
  - Tumblr (NPF API v2)

## Setup

See [docs/SETUP.md](docs/SETUP.md) for environment variable names and optional Docker/cloud-free-tier setup. No `.env` or `.env.example` files are committed to this repository.

## Commands

```powershell
pnpm install
pnpm build
pnpm typecheck
pnpm test
```
