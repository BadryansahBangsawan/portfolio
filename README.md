<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="public/brand/lockup-dark@2x.png" />
  <img src="public/brand/lockup-light@2x.png" alt="Badryansah Bangsawan" width="270" />
</picture>

### badryansahbangsawan.my.id

Personal site of **Badryansah Bangsawan** — a portfolio with a live dashboard, a realtime chat room,<br/>
an AI that answers questions about me, and an admin panel that AI agents can drive over **MCP**.

[![Live site](https://img.shields.io/badge/live-badryansahbangsawan.my.id-FF5A1F?style=flat-square)](https://badryansahbangsawan.my.id)
[![Next.js 16](https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=nextdotjs)](https://nextjs.org)
[![React 19](https://img.shields.io/badge/React-19-149ECA?style=flat-square&logo=react&logoColor=white)](https://react.dev)
[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers%20·%20D1%20·%20R2-F38020?style=flat-square&logo=cloudflare&logoColor=white)](https://developers.cloudflare.com/workers/)
[![MCP](https://img.shields.io/badge/MCP-Streamable%20HTTP-111113?style=flat-square)](docs/mcp.md)
[![License: MIT](https://img.shields.io/badge/license-MIT-111113?style=flat-square)](LICENSE)

[**Live site**](https://badryansahbangsawan.my.id) · [Architecture](docs/architecture.md) · [Development](docs/development.md) · [Deployment](docs/deployment.md) · [MCP server](docs/mcp.md) · [Admin](docs/admin.md) · [Brand](docs/BRAND.md)

<br/>

<img src="docs/screenshots/home.png" alt="Home page" width="100%" />

</div>

## Highlights

<table>
<tr>
<td width="50%" valign="top">

**Live, not static**
The top bar switches to the song I'm playing on Spotify, and visitors can listen along. Home and the Dashboard show my GitHub contributions and Monkeytype stats in near real time.

</td>
<td width="50%" valign="top">

**Realtime chat room**
Sign in with Google and talk to other visitors. One Durable Object fans messages out over hibernating WebSockets; `@cs` in a message gets an answer from the AI.

</td>
</tr>
<tr>
<td valign="top">

**Smart Talk**
An AI that knows my projects, career, and stack, and replies in the visitor's language. It runs through OmniRoute (any OpenAI-compatible gateway); its prompt, FAQ, and model are editable from the admin.

</td>
<td valign="top">

**Full admin panel**
Home & Profile, Projects with a Markdown editor, About (EN/ID), Media Library, chat moderation, Inbox, Smart Talk, Integrations, MCP, and Settings — everything on the site is editable without a deploy. Tag a GitHub repo `portfolio` and it shows up as a draft project.

</td>
</tr>
<tr>
<td valign="top">

**MCP server**
Generate a token in the admin, choose read / write / delete per page, and let Claude, Cursor, or ChatGPT manage the site. Every call is logged; denied calls show as `403`.

</td>
<td valign="top">

**Built for the edge**
Next.js 16 on Cloudflare Workers via OpenNext, D1 + Drizzle for data, R2 for media, Email Service for mail, Web Analytics for traffic, and rate limits on every public form.

</td>
</tr>
</table>

<table>
<tr>
<td width="50%"><img src="docs/screenshots/home-glance.png" alt="Live bento on Home" /></td>
<td width="50%"><img src="docs/screenshots/dashboard.png" alt="Dashboard" /></td>
</tr>
<tr>
<td align="center"><sub>Home · live “At a glance” bento</sub></td>
<td align="center"><sub>Dashboard · Spotify, GitHub, Monkeytype</sub></td>
</tr>
<tr>
<td colspan="2"><img src="docs/screenshots/smart-talk.png" alt="Smart Talk" /></td>
</tr>
<tr>
<td colspan="2" align="center"><sub>Smart Talk · ask the AI anything about me</sub></td>
</tr>
</table>

## Pages

| Public | Admin (`/admin`) |
| --- | --- |
| Home, About, Projects, Project detail | Overview, Home & Profile |
| Dashboard (Spotify, GitHub, Monkeytype) | Projects (list + editor), About, Media Library |
| Chat Room, Smart Talk, Contact | Chat Room moderation, Inbox, Smart Talk |
| Privacy, Terms, maintenance page | Integrations, MCP Server, Settings |

Every public page is available in English and Indonesian (`/en`, `/id`) and in dark and light themes, with a floating dock on desktop and a bottom dock on mobile. `⌘K` opens a command palette.

## How it fits together

```mermaid
flowchart LR
  visitor([Visitor / admin]) -->|HTTPS| worker
  agent([AI agent<br/>Claude · Cursor · ChatGPT]) -->|MCP + Bearer token| worker
  subgraph cf [Cloudflare]
    worker[Worker entry<br/>worker/index.ts]
    worker -->|/api/chat/ws| room[(ChatRoom<br/>Durable Object)]
    worker --> next[Next.js 16 via OpenNext]
    next --> d1[(D1 · Drizzle)]
    next --> r2[(R2 · /media)]
    next --> mail[Email Service]
  end
  next --> ext[Spotify · GitHub · Monkeytype<br/>OmniRoute · Web Analytics]
```

More in [docs/architecture.md](docs/architecture.md).

## Tech stack

| Concern | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router, React 19, React Compiler) |
| Hosting | Cloudflare Workers via [`@opennextjs/cloudflare`](https://opennext.js.org/cloudflare), custom entry in `worker/index.ts` |
| Data | D1 + Drizzle ORM (migrations in `drizzle/`), R2 for media served at `/media/*` |
| Realtime | Durable Object `ChatRoom` with WebSocket hibernation |
| Auth | better-auth with Google; admins from `ADMIN_EMAILS` plus Settings → Admin access |
| AI | OmniRoute (OpenAI-compatible) for Smart Talk and the `@cs` chat bot |
| Email | Cloudflare Email Service (`send_email` binding) |
| Analytics | Cloudflare Web Analytics (beacon + GraphQL for the admin Overview) |
| UI | Tailwind CSS v4, GSAP (ScrollTrigger, SplitText, Flip, Draggable), lucide icons |
| i18n | next-intl — English and Indonesian |
| MCP | `mcp-handler` + `@modelcontextprotocol/server`, Streamable HTTP at `/api/mcp` |
| Tooling | bun, TypeScript, ESLint, knip, Wrangler |

## Quick start

Requires [bun](https://bun.sh) and a Cloudflare account (Wrangler provides D1, R2, and the other bindings locally).

```bash
git clone https://github.com/BadryansahBangsawan/portfolio.git
cd portfolio
bun install
cp .dev.vars.example .dev.vars    # fill in the secrets you need
bun run db:migrate:local          # create the local D1 schema
bun run dev                       # http://localhost:3000
```

The full list of secrets, how to test realtime chat, and the checks to run before committing are in [docs/development.md](docs/development.md).

## Scripts

| Command | What it does |
| --- | --- |
| `bun run dev` | Next.js dev server with Cloudflare bindings |
| `bun run typecheck` | Route types + `tsc` for the app and `scripts/` |
| `bun run lint` | ESLint |
| `bun run db:generate` | New Drizzle migration after editing `src/server/db/schema.ts` |
| `bun run db:migrate:local` / `db:migrate:remote` | Apply migrations to local / remote D1 |
| `bun run preview` | Production build served locally by Wrangler |
| `bun run deploy` | Build and deploy to **staging** |
| `bun run deploy:production` | Build and deploy to the live domain |

## Project structure

```
src/
├── app/
│   ├── [locale]/(site)/   public pages (en / id)
│   ├── admin/             admin panel + sign-in
│   ├── api/               route handlers (chat, contact, smart-talk, mcp, admin…)
│   └── media/[...key]     media served from R2
├── features/              page-level components, one folder per page
├── components/            shared UI: site chrome, admin kit, motion, brand
├── server/
│   ├── db/                Drizzle schema + client
│   ├── admin/             admin domain logic (shared with MCP)
│   ├── integrations/      Spotify, GitHub, Monkeytype, AI, email, analytics
│   └── mcp/               tokens, tools, handler
├── messages/              en.json, id.json
└── i18n/                  next-intl routing
worker/                    Worker entry + ChatRoom Durable Object
drizzle/                   SQL migrations
docs/                      documentation, brand guide, screenshots
design/                    Pencil source (.pen), logo work, image and UI references
```

## Documentation

| Guide | Covers |
| --- | --- |
| [Architecture](docs/architecture.md) | Request flow, data, realtime chat, integrations, auth, security notes |
| [Development](docs/development.md) | Setup, secrets and legacy names, database, testing chat, checks, conventions |
| [Deployment](docs/deployment.md) | Production and staging, rollback, secrets, analytics setup, migration history |
| [MCP server](docs/mcp.md) | Tokens, permissions, client setup, the full tool list |
| [Admin panel](docs/admin.md) | What each admin page does |
| [Brand](docs/BRAND.md) | The Switch B logo, colours, files, and usage rules |

## License

Code is released under the [MIT License](LICENSE). The name, logo, photos, and written content belong to Badryansah Bangsawan — fork the code, but please don't publish it as your own personal site with my content.
