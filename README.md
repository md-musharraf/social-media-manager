# social-media-manager

Multi-tenant Autonomous Social Media Management System (**Personal + Agency + SaaS**).

## Packages & Apps

- **`@smms/shared`** — AES-256-GCM secret vault, SHA-256 idempotency keys, Zod schemas, Hinglish/Indic-aware pre-flight guard (`#हिंदी` combining marks, X link-fee warning, banned brand terms, uppercase spam detection), and `9:16` safe-zone specs. Includes browser-safe subpath `@smms/shared/browser`.
- **`@smms/db`** — 11-table multi-tenant Drizzle PostgreSQL schema, generated SQL migration, and strict RBAC/tenant isolation guards.
- **`@smms/platforms`** — Unified adapter registry covering **all 18 platforms** with SSRF-safe HTTPS guards, secret redaction, `dryRun` mode, and partial-failure double-post protection:
  - **Tier 1 (Free & open):** Bluesky, Mastodon, Telegram, Discord, YouTube & Shorts, Dev.to, Hashnode, WordPress, Tumblr
  - **Tier 2 (Free official APIs, app review for public SaaS):** Instagram (Feed/Carousel/Reel/Story + First Comment), Facebook Pages, Threads, LinkedIn, Pinterest v5, TikTok
  - **Tier 3 (BYOK / legacy / hybrid handoff):** X (BYOK pay-per-use + link-in-reply guidance), Reddit (pre-approved OAuth), WhatsApp Status (Hybrid Mobile Handoff)
- **`@smms/engine`** — Zero-Missed-Post retry executor (exponential backoff, DLQ hook, parent-idempotency guard), 7-day token-expiry scanner, Evergreen auto-recycler, Story sequence spacing planner, 1-to-many repurposer (local templates + optional Gemini via `GEMINI_API_KEY`), No-Login Magic Approval token issuer/verifier (SHA-256 at rest), and IF-THEN growth rule evaluator. Includes browser-safe subpath `@smms/engine/rules`.
- **`@smms/web`** — Next.js App Router + Tailwind + PWA publishing desk with:
  - Unified multi-platform **Composer**, live **Pre-Flight Guard**, **1-to-Many Repurposer**, **Dry-Run Queue Trace**, and interactive **9:16 Safe-Zone Proof Frame**
  - **Story Sequence Planner** with auto-spacing
  - **Weekly Calendar** (sample local queue with day-shift controls)
  - **Channels Registry** (searchable 18-platform capabilities table)
  - **Brand Brain** (live banned words wired to pre-flight) + **No-Login Client Approval Links** (`/approve/[postId]`)
  - **Automation** (live IF-THEN growth rules tester, Evergreen ranking, Token expiry watch)

## Setup

See [docs/SETUP.md](docs/SETUP.md) for environment variable names and optional Docker/cloud-free-tier setup. No `.env` or `.env.example` files are committed to this repository.

Optional AI repurposing key (server-only env var in your local `.env`): `GEMINI_API_KEY`. Without it, `/api/repurpose` cleanly runs in `local_template` mode.

## Commands

```powershell
pnpm install
pnpm build
pnpm typecheck
pnpm test
pnpm --filter @smms/web dev
```
