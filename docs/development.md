# Development

[← Back to README](../README.md)

## Setup

```bash
bun install
cp .dev.vars.example .dev.vars        # fill in the secrets you need
bun run db:migrate:local              # create the local D1 schema
bun run dev                           # http://localhost:3000
```

`next dev` gets D1, R2 and the other bindings through Wrangler's platform proxy (`initOpenNextCloudflareForDev()` in `next.config.ts`). Local data lives in `.wrangler/state`.

## Secrets

Local values go in `.dev.vars` (gitignored). On Cloudflare each one is a Worker secret (`bunx wrangler secret put <NAME>`).

| Name | Used for |
| --- | --- |
| `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` | Session signing and the public origin (`BETTER_AUTH_URL` defaults to `SITE_URL`) |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google sign-in. Redirect URI: `<origin>/api/auth/callback/google` |
| `ADMIN_EMAILS` | Comma-separated owner accounts (always admins) |
| `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`, `SPOTIFY_REFRESH_TOKEN` | Now playing. Admin → Integrations → Reconnect stores a fresh refresh token in D1 (redirect URI `<origin>/api/admin/integrations/spotify/callback`) |
| `GITHUB_TOKEN` | Contributions calendar (read-only) |
| `MONKEYTYPE_API_KEY` | Typing stats |
| `TURNSTILE_SECRET_KEY` | Contact form spam check; without it the widget is hidden and only rate limiting applies |
| `OMNIROUTE_BASE_URL`, `OMNIROUTE_MODEL`, `OMNIROUTE_API_KEY` | Smart Talk and the `@cs` bot |
| `CF_ANALYTICS_TOKEN`, `CF_WEB_ANALYTICS_SITE_TAG`, `CF_BEACON_TOKEN` | Admin Overview traffic (see [deployment.md](deployment.md#analytics)) |

Plain vars (`SITE_URL`, `EMAIL_FROM`, `TURNSTILE_SITE_KEY`, `CF_ACCOUNT_ID`) live in `wrangler.jsonc`.

### Legacy names

The production worker kept the secrets of the previous deployment, and the code reads their old names as fallbacks (`src/lib/env.ts`, `src/server/integrations/ai.ts`):

| Old name | Stands in for |
| --- | --- |
| `NEXTAUTH_SECRET` | `BETTER_AUTH_SECRET` (also signs chat tickets) |
| `GITHUB_READ_USER_TOKEN_PERSONAL` | `GITHUB_TOKEN` |
| `XAI_API_KEY` + `XAI_MODEL` | The AI provider while `OMNIROUTE_API_KEY` is empty |

## Database

```bash
bun run db:generate          # after editing src/server/db/schema.ts
bun run db:migrate:local
bun run db:migrate:remote
bunx wrangler d1 execute DB --local --command "select count(*) from projects"
```

## Testing realtime chat

The `ChatRoom` Durable Object only runs in workerd, so `next dev` shows the chat without live updates. Test it with the production build:

```bash
rm -rf .open-next && bunx opennextjs-cloudflare build
bunx wrangler dev --port 8799
```

## Checks

```bash
bun run typecheck && bun run lint && bunx knip
```

- React Compiler lint (react-hooks v7) is on: no `setState` inside effects, no ref reads during render.
- Turbopack HMR sometimes keeps a stale module after editing server files; restart `bun run dev` if an error looks impossible.
- The repo path contains apostrophes; `patches/@opennextjs%2Fcloudflare@1.20.13.patch` keeps OpenNext's generated `require` paths valid.
- The MCP SDK's default JSON-schema validator uses `new Function`, which workerd forbids; `next.config.ts` aliases it to the SDK's workerd shim.

## Conventions

- One Conventional Commit per feature (`feat(admin): …`, `fix(spotify): …`).
- Server-only modules import `server-only`; admin and MCP share the same domain functions in `src/server/admin`.
- UI strings live in `src/messages/en.json` and `id.json`; the admin is English only.
