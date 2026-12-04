<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Repo guide

Next.js 16 on Cloudflare Workers via OpenNext, with D1 + Drizzle, better-auth (Google), next-intl, and an MCP endpoint at `/api/mcp`. Live: <https://badryansahbangsawan.my.id>.

```bash
bun install
cp .dev.vars.example .dev.vars   # secrets stay local; never commit
bun run dev                       # next dev
bun run db:migrate:local          # apply D1 migrations locally
bun run check                     # typecheck, lint, bun test, knip, next build
```

- Deploy: `bun run deploy` (staging) or `bun run deploy:production`; both build with `opennextjs-cloudflare`. Run `bun run db:migrate:remote` first when `drizzle/` has a new migration, and `bun run cf-typegen` after changing bindings.
- Services: Cloudflare Workers/D1/R2, Google OAuth, GitHub API + webhook, Spotify (now playing), Monkeytype, OmniRoute (AI gateway), Cloudflare Turnstile + Web Analytics.
- Secrets live only in `.dev.vars` or `wrangler secret`; never print or commit values.
- Never touch `drizzle/meta/`, `.open-next/`, or `public/brand` assets that the owner designed; regenerate generated files instead of hand-editing.
