# Deployment

[← Back to README](../README.md)

## Production

| | |
| --- | --- |
| Worker | `badryansahbangsawan-my-id` |
| Domains | `badryansahbangsawan.my.id` (custom domain); `www.` is also attached and redirected to the apex |
| D1 | `badryansahbangsawan-my-id` |
| R2 | `badryansahbangsawan-media` |
| Durable Object | `ChatRoom` (migration `v1`) |
| Cron | `17 * * * *`, the GitHub → Projects import |
| Browser Rendering | `BROWSER` binding, for project cover screenshots |

```bash
bun run db:migrate:remote    # when drizzle/ has new migrations
bun run deploy:production    # opennextjs-cloudflare build + deploy
```

Run `db:migrate:remote` before deploying when a migration is new; `0003_github_imports.sql` adds the `github_imports` table the cron writes to. The cron runs on production only: `env.staging` overrides `triggers` with no crons, because staging shares the production D1 and R2 and would import every repo twice. Staging keeps the `BROWSER` binding.

Pushing to GitHub does not deploy; deploys are run from a machine logged in with `wrangler login`.

### Rollback

```bash
bunx wrangler deployments list
bunx wrangler rollback <version-id>
```

The hourly cron trigger is a script setting, not part of a version. After rolling back to a version from before the GitHub import, clear it with `"triggers": { "crons": [] }` in `wrangler.jsonc` and redeploy, or roll forward.

## Staging

`bun run deploy` builds and deploys `env.staging` (`badryansahbangsawan-my-id-staging.badryansah99.workers.dev`). Wrangler environments don't inherit bindings, so `env.staging` in `wrangler.jsonc` repeats them; staging shares the D1 database and R2 bucket with production. Staging is a separate worker, so it needs its own secrets:

```bash
bunx wrangler secret bulk staging-secrets.json --env staging
```

The bundle is above the free 3 MB limit, so the account needs Workers Paid.

## Secrets

Production keeps the secrets it already had (see [development.md](development.md#legacy-names) for the old names the code accepts). Set or change one with:

```bash
bunx wrangler secret put <NAME>
```

## Analytics

The admin Overview reads Cloudflare Web Analytics through the GraphQL API.

1. Cloudflare dashboard → **Analytics & Logs → Web Analytics → Add a site** → `badryansahbangsawan.my.id` → **Enable** (automatic setup injects the beacon, so `CF_BEACON_TOKEN` is not needed).
2. Create an API token with **Account → Account Analytics → Read** for the account.
3. Set the token and the site tag:

```bash
bunx wrangler secret put CF_ANALYTICS_TOKEN
bunx wrangler secret put CF_WEB_ANALYTICS_SITE_TAG
```

Admin → Integrations → Cloudflare Web Analytics → **Test** confirms it. Data starts from the day the site is enabled.

Production is set up: the site (tag `911de9d303a04aa48032497528d2c543`) uses automatic setup, and `CF_ANALYTICS_TOKEN` is the account-owned token "badryansahbangsawan-my-id · Web Analytics (read)". Leave `CF_BEACON_TOKEN` unset there, or the beacon loads twice and every visit is counted twice.

## Still to set up

- **Email:** onboard the domain in Cloudflare Email Service so the contact form, inbox replies and chat reply notices can send (`EMAIL_FROM` is `noreply@badryansahbangsawan.my.id`).
- **Turnstile:** create a widget, put its site key in `TURNSTILE_SITE_KEY` (`wrangler.jsonc`) and set `TURNSTILE_SECRET_KEY`.
- **OmniRoute:** set `OMNIROUTE_API_KEY` to move the AI off the xAI fallback.

## Migration history

On 2026-10-26 the site moved from the previous worker (D1 `portfolio`, KV for media) to this build. `scripts/migrate-legacy.ts` copied the content, chat history and images into the new D1 and R2. It empties the target tables first, so it must not be run again now that content is edited in the new admin. The old D1 database and KV namespaces are no longer bound to the worker.
