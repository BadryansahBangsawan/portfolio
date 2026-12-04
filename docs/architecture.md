# Architecture

[← Back to README](../README.md)

## Request flow

Every request reaches one Cloudflare Worker, `badryansahbangsawan-my-id`. Its entry, `worker/index.ts`, does three things before handing off to Next.js (built with OpenNext into `.open-next/worker.js`):

1. **`www.` → apex.** Any `www.badryansahbangsawan.my.id` request gets a 301 to the same path on the apex. The Google sign-in state cookie is host-only and the OAuth callback is registered on the apex, so a login started on `www.` would otherwise fail with `state_mismatch`.
2. **`/api/chat/ws` → Durable Object.** WebSocket upgrades go straight to the single `ChatRoom` Durable Object (`idFromName("global")`).
3. **`/_next/image` → R2-aware assets.** OpenNext's image optimizer reads local URLs only through `env.ASSETS`, but `/media/*` lives in R2. For image requests the entry passes an `ASSETS` wrapper that serves `/media/<key>` straight from the bucket.
4. **Hourly cron → GitHub import** (not a request). The `scheduled` handler (`17 * * * *`, production only) POSTs to `/api/github/sync` with an `x-cron-key` header, an HMAC derived from the auth secret; the route answers 401 without it. The import turns repos tagged `portfolio` into draft projects.

Everything else is the Next.js app: public pages under `src/app/[locale]/(site)`, the admin under `src/app/admin`, route handlers under `src/app/api`, and `src/app/media/[...key]` serving R2 objects.

There is no middleware (`proxy.ts`): locales are always prefixed (`/en`, `/id`), `/` redirects using the default language from Settings, and every layout calls `setRequestLocale`.

## Data

D1 (SQLite) through Drizzle ORM. Schema in `src/server/db/schema.ts` and `auth-schema.ts`, migrations in `drizzle/` (applied with `wrangler d1 migrations apply`, never `push`).

| Area | Tables |
| --- | --- |
| Auth (better-auth) | `user`, `session`, `account`, `verification` |
| Content | `projects`, `story_blocks`, `careers`, `education`, `social_links`, `media` |
| Site documents | `settings` (one JSON document per key, see below) |
| Chat | `chat_messages`, `chat_reactions`, `chat_blocks` |
| Contact | `inbox_messages`, `inbox_replies` |
| AI | `smart_talk_logs` |
| Admin | `activity_log` |
| GitHub import | `github_imports` (one row per imported repo, so a repo is never imported twice) |
| MCP | `mcp_tokens`, `mcp_calls` |

Media files live in the R2 bucket `badryansahbangsawan-media` under `projects/`, `logos/`, `files/` and `other/`; the `media` table records metadata (size, dimensions, alt text) and `mediaUrl(key)` builds `/media/<key>`.

### Settings documents

`src/server/settings.ts` defines one zod schema per key with defaults taken from the design, so a missing or partial row still yields a complete value. `getSetting(key)` is deduplicated per request; `setSetting(key, value)` validates before writing.

| Key | Holds |
| --- | --- |
| `profile` | Name, roles (EN/ID), bio, location, availability, email, current role |
| `home` | Section order/visibility, tech stack, Smart Talk suggestions on Home |
| `smartTalk` | System prompt, FAQ, model, temperature, answer length, suggestions |
| `chat` | Room open/closed, word filter, `@cs` bot on/off |
| `spotify` | Refresh token from Admin → Integrations → Reconnect (never exposed over MCP) |
| `mcp` | MCP server on/off |
| `access` | Extra admin emails (owners come from `ADMIN_EMAILS`) |
| `site` | Maintenance mode + message, default language |
| `seo` | Title, description, keywords, share image |
| `about` | Resume and portfolio download links |
| `githubImport` | Import on/off, the "also new repos" start date, last run (never exposed over MCP) |

## Realtime chat

- Visitors fetch a two-minute HMAC-signed ticket from `/api/chat/ticket` (signed-in users get their identity, everyone else an anonymous presence key), then open `wss://…/api/chat/ws?ticket=…`.
- `ChatRoom` (`worker/chat-room.ts`) uses WebSocket hibernation, deduplicates presence per user, and broadcasts messages, deletions, typing and presence.
- Messages are written to D1 by the Next.js API (`src/server/chat.ts`) and then broadcast through the Durable Object, so the admin and MCP can query history.
- The word filter flags messages for review, blocked emails cannot post, and `@cs` gets an answer from the AI posted as the CS bot.

## Integrations

| Service | Module | Notes |
| --- | --- | --- |
| Spotify | `src/server/integrations/spotify.ts` | Refresh-token flow; one Spotify call shared per isolate for 3 s; clients poll every 5 s |
| GitHub | `github.ts` | GraphQL contributions calendar, cached |
| GitHub import | `github-import/sync.ts` | Hourly cron → draft projects from repos tagged `portfolio`; README → AI draft, cover from Browser Rendering (`screenshot.ts`) |
| Monkeytype | `monkeytype.ts` | Public profile + personal bests, cached 10 min |
| AI | `ai.ts` | OpenAI-compatible: OmniRoute, or xAI while OmniRoute has no key |
| Email | `email.ts` | Cloudflare Email Service binding, HTML-escaped templates |
| Analytics | `cf-analytics.ts` | Web Analytics GraphQL, cached 10 min |

`src/server/cache.ts` caches JSON results in the Workers Cache API (per colo) with an isolate-memory fallback.

## Auth and admin

better-auth with Google, sessions in D1, cookie prefix `bb`. `getSessionUser()` resolves the user once per request; an admin is any email in `ADMIN_EMAILS` (owners) or in the `access` settings document. Admin pages call `requireAdminPage()`, admin API routes `requireAdminApi()`, and server actions go through `adminAction()` (`src/server/admin/guard.ts`), which checks the session, logs activity and turns errors into a serialisable result.

## Security notes

- No database credentials reach the browser; every write goes through authenticated server code.
- Chat posts take name and email from the session, never from the request body.
- Public forms are rate limited with Workers rate-limit bindings (`CONTACT_LIMITER`, `AI_LIMITER`, `CHAT_LIMITER`); the contact form also uses Turnstile when its secret is set.
- Uploaded SVGs are served with a sandboxing CSP.
- MCP tokens are stored as SHA-256 hashes, scoped per page and level, and every call is logged (see [mcp.md](mcp.md)).
