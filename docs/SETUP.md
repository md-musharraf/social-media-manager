# SMMS Setup Guide

This project never commits `.env` or `.env.example` files. Create a local, git-ignored `.env` file manually when connecting real services.

## Required Environment Variables

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection URL (local Docker or Neon/Supabase free tier) |
| `REDIS_URL` | Redis URL for BullMQ scheduler (local Docker or Upstash free tier) |
| `ENCRYPTION_KEY_HEX` | 64 hex chars (32 bytes) for AES-256-GCM OAuth token encryption. Generate with: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `S3_ENDPOINT` | MinIO (`http://localhost:9000`) or Cloudflare R2 endpoint |
| `S3_BUCKET` | Media storage bucket name |
| `S3_ACCESS_KEY_ID` | Object storage access key |
| `S3_SECRET_ACCESS_KEY` | Object storage secret key |

## Optional Tier 1 Free Platform Credentials

Credentials are encrypted per workspace in `social_accounts` (never hard-coded):

- **Bluesky**: Identifier (handle/email) + App Password (from Settings → App Passwords)
- **Mastodon**: Instance URL (`https://mastodon.social`, etc.) + Access Token (`write:statuses`)
- **Telegram**: Bot Token (`@BotFather`) + Channel/Group `@username` or numeric chat ID
- **Discord**: Channel Webhook URL (`https://discord.com/api/webhooks/...`)
- **YouTube Data API v3**: Google OAuth2 Client ID, Client Secret, Refresh Token (upload scope)
- **Dev.to**: API Key (Settings → Extensions)
- **Hashnode**: Personal Access Token + Publication ID
- **WordPress**: HTTPS Site URL + Username + Application Password
- **Tumblr**: Blog Identifier + OAuth2 Access Token

## Commands

```powershell
pnpm install
pnpm build
pnpm typecheck
pnpm test
```

## Optional Local Infrastructure (Docker)

If Docker is installed:

```powershell
docker compose up -d
```

Without Docker, point `DATABASE_URL` to a free Neon/Supabase Postgres database and `REDIS_URL` to Upstash Redis.
