# Admin panel

[← Back to README](../README.md)

The admin lives at `/admin`. Sign in with Google; access is limited to the accounts in `ADMIN_EMAILS` plus those added in **Settings → Admin access**.

Everything a visitor sees can be changed here without a deploy.

## Content

| Page | What you can do |
| --- | --- |
| **Overview** | Traffic from Cloudflare Web Analytics, chat / Smart Talk / inbox totals, items that need attention, recent activity |
| **Home & Profile** | Name, bio, rotating roles, location, availability status, the order and visibility of home sections, the tech stack |
| **Projects** | Search and filter, toggle visible / featured, reorder, bulk actions, open the editor |
| **Project editor** | Title, slug, description, category, cover and gallery, stack, links, Markdown body, publish settings |
| **About** | Story paragraphs, career and education entries in English and Indonesian, downloadable files |
| **Media Library** | Upload to R2, see where each file is used, edit alt text, replace or delete unused files |

## Engagement

| Page | What you can do |
| --- | --- |
| **Chat Room** | Read every message, reply as the author, pin, hide, delete, block a user, open or close the room |
| **Inbox** | Contact form messages: read, reply by email, archive, export CSV |
| **Smart Talk** | Edit the system prompt, FAQ, suggestions, and model settings; review recent questions and feedback |

## System

| Page | What you can do |
| --- | --- |
| **Integrations** | See whether Spotify, GitHub, GitHub → Projects, Monkeytype, OmniRoute, Web Analytics, and email work, test each one, reconnect Spotify, run the GitHub import |
| **MCP Server** | Turn the server on or off, create and revoke tokens, read the call log — see [mcp.md](mcp.md) |
| **Settings** | Social links, SEO and share image, admin access, maintenance mode, default language |

## GitHub → Projects

The **GitHub → Projects** card on Integrations turns public repos into draft projects. Every hour it imports repos with the topic `portfolio`; **Sync now** runs it on demand. **Also new repos** adds public repos created after the moment you switched it on. Forks, archived and private repos are skipped.

- Every import is a hidden draft. Nothing is published automatically: open it in **Projects**, edit, then publish.
- The title, a one-sentence description (up to 160 characters) and the Markdown body are written in English by the AI from the repo's README, with a plain metadata fallback if the AI fails. The stack comes from `package.json`, the repo languages and its topics.
- The cover is a screenshot of the repo's homepage, or GitHub's social preview card when there is no homepage or the screenshot fails. If both fail, the draft has no cover.
- At most 3 repos are imported per run. A repo is imported once: deleting its draft does not bring it back.
- A failed repo is retried on the next run and named on the card (`failing: …`).
- Waiting drafts are listed in **Overview → Needs attention**. MCP `get_dashboard_stats` shows that item only to tokens with projects read access.

## Notes

- Owner accounts from `ADMIN_EMAILS` can't be removed in the UI.
- Admin writes and MCP writes both appear in the activity feed on the Overview.
- Maintenance mode shows a "back soon" page to visitors; signed-in admins still see the site.
