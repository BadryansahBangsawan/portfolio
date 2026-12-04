# MCP server

[← Back to README](../README.md)

The site exposes a [Model Context Protocol](https://modelcontextprotocol.io) server, so AI agents can read and manage the portfolio the same way the admin panel does.

| | |
| --- | --- |
| Endpoint | `https://badryansahbangsawan.my.id/api/mcp` |
| Transport | Streamable HTTP |
| Auth | `Authorization: Bearer bbp_live_…` |
| Built with | `mcp-handler` + `@modelcontextprotocol/server` |

## Tokens

Create tokens in **Admin → MCP Server**.

- Each token has a **read / write / delete** permission per page: Home & Profile, Projects, About, Media, Chat Room, Inbox, Smart Talk, Settings.
- Presets: *Read only*, *Read · Write*, *Full access*, or custom.
- Optional expiry: 7, 30, 90, or 365 days, or never. Tokens can be revoked at any time.
- A token acts as the admin who created it and stops working if that account is removed from admin access.
- Only a SHA-256 hash is stored, so the full token is shown **once**, right after it is created.

## Connecting a client

**Claude Code**

```bash
claude mcp add --transport http portfolio \
  https://badryansahbangsawan.my.id/api/mcp \
  --header "Authorization: Bearer bbp_live_…"
```

**Cursor** — `~/.cursor/mcp.json`

```json
{
  "mcpServers": {
    "portfolio": {
      "url": "https://badryansahbangsawan.my.id/api/mcp",
      "headers": { "Authorization": "Bearer bbp_live_…" }
    }
  }
}
```

**Claude Desktop** — Settings → Developer → Edit config (uses `mcp-remote`)

```json
{
  "mcpServers": {
    "portfolio": {
      "command": "npx",
      "args": ["-y", "mcp-remote", "https://badryansahbangsawan.my.id/api/mcp", "--header", "Authorization:${AUTH}"],
      "env": { "AUTH": "Bearer bbp_live_…" }
    }
  }
}
```

**ChatGPT** — Settings → Apps & Connectors → Developer mode → Create

```
Name:            Portfolio
MCP server URL:  https://badryansahbangsawan.my.id/api/mcp
Authentication:  Custom header
  Authorization: Bearer bbp_live_…
```

The admin page generates these snippets with your token already filled in.

## Tools

A token only sees the tools its permissions allow. The `delete` level also covers publishing.

### Read (10)

| Tool | Page | Description |
| --- | --- | --- |
| `get_site` | Settings | Site title, SEO, social links, maintenance and language options |
| `get_home` | Home | Profile, hero text, roles, availability, home sections and tech stack |
| `list_projects` | Projects | All projects with status, category and links (without the long body) |
| `get_project` | Projects | One project by id or slug, including the markdown body |
| `get_about` | About | Story paragraphs (EN/ID), career and education entries |
| `list_media` | Media | Files in the media library with URLs and where they are used |
| `list_chat_messages` | Chat | Chat room messages, filterable by flagged/pinned/hidden |
| `list_inbox` | Inbox | Contact form messages (unread, all or archived) |
| `get_smart_talk` | Smart Talk | System prompt, FAQ, model settings and recent questions |
| `get_dashboard_stats` | Home | Traffic, chat, inbox, Smart Talk and content totals from the Overview (inbox/chat notes need read on those pages; the activity feed needs read on every page) |

### Write (9)

| Tool | Page | Description |
| --- | --- | --- |
| `update_home` | Home | Change profile and home fields (partial update) |
| `create_project` | Projects | Create a project as a hidden draft (publish_project makes it live) |
| `update_project` | Projects | Change fields of a project (partial update) |
| `update_about` | About | Replace story paragraphs or create/update a career or education entry |
| `upload_media` | Media | Add an image or PDF from an https URL or base64 data |
| `reply_chat` | Chat | Post in the chat room as the author, optionally as a reply |
| `reply_inbox` | Inbox | Email a reply to a contact form message |
| `update_smart_talk` | Smart Talk | Change the Smart Talk prompt, FAQ, suggestions or model settings |
| `update_settings` | Settings | Change SEO, default language, maintenance message or social links |

### Publish & delete (6)

| Tool | Page | Description |
| --- | --- | --- |
| `publish_project` | Projects | Publish or unpublish a project on the live site |
| `delete_project` | Projects | Delete a project and its unused images (`confirm: true`) |
| `delete_media` | Media | Delete a file that nothing uses any more (`confirm: true`) |
| `delete_message` | Chat | Delete a chat message (`confirm: true`) |
| `block_user` | Chat | Block an email from the chat and sign them out (`confirm: true`) |
| `toggle_maintenance` | Settings | Turn the visitor-facing maintenance page on or off |

## Behaviour

- Deletes and blocks require `confirm: true`.
- Partial updates only change the fields that are sent.
- Every call is logged with its status and duration in Admin → MCP Server; denied calls show as `403`.
- Writes also appear in the admin activity feed.
- The whole server can be switched off on the same page; clients then get `503`.

## Code

| File | Contents |
| --- | --- |
| `src/lib/mcp.ts` | Pages, permission levels, and the tool catalog |
| `src/server/mcp/tools.ts` | Tool implementations (they call the same server modules as the admin) |
| `src/server/mcp/` | Token hashing, permission checks, call logging |
| `src/app/api/mcp/route.ts` | The HTTP endpoint |
| `src/features/admin/mcp/McpAdmin.tsx` | The admin page |
