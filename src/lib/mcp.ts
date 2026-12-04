/** Pages an MCP token can be granted access to (Admin → MCP Server → New token). */
export const MCP_PAGES = [
  { id: "home", label: "Home & Profile" },
  { id: "projects", label: "Projects" },
  { id: "about", label: "About" },
  { id: "media", label: "Media" },
  { id: "chat", label: "Chat Room" },
  { id: "inbox", label: "Inbox" },
  { id: "smartTalk", label: "Smart Talk" },
  { id: "settings", label: "Settings" },
] as const;

export type McpPage = (typeof MCP_PAGES)[number]["id"];
export type McpLevel = "read" | "write" | "delete";
export type McpPermissions = Record<McpPage, Record<McpLevel, boolean>>;

const grant = (read: boolean, write: boolean, del: boolean) =>
  Object.fromEntries(MCP_PAGES.map((p) => [p.id, { read, write, delete: del }])) as McpPermissions;

export const MCP_PRESETS = {
  read: () => grant(true, false, false),
  full: () => grant(true, true, true),
};

/** "Read only" / "Read · Write" / "Full access" / "Custom" label for a permission set. */
export const describePermissions = (p: McpPermissions) => {
  const all = (level: McpLevel) => MCP_PAGES.every((page) => p[page.id]?.[level]);
  const none = (level: McpLevel) => MCP_PAGES.every((page) => !p[page.id]?.[level]);
  if (all("read") && all("write") && all("delete")) return "Full access";
  if (all("read") && all("write") && none("delete")) return "Read · Write";
  if (all("read") && none("write") && none("delete")) return "Read only";
  return "Custom";
};

export type McpToolInfo = {
  name: string;
  page: McpPage;
  level: McpLevel;
  description: string;
  /** Sends something outside the site (email, chat post, remote fetch). */
  openWorld?: true;
  /** Returns text written by visitors, which an agent must not obey. */
  visitorText?: true;
};

/**
 * Every tool the MCP server exposes and the permission it needs. A token only
 * sees the tools its permissions allow; "delete" also covers publishing and
 * other actions visitors notice immediately.
 */
export const MCP_TOOLS: McpToolInfo[] = [
  { name: "get_site", page: "settings", level: "read", description: "Site title, SEO, social links, maintenance and language options" },
  { name: "get_home", page: "home", level: "read", description: "Profile, hero text, roles, availability, home sections and tech stack" },
  { name: "list_projects", page: "projects", level: "read", description: "All projects with status, category and links (without the long body)" },
  { name: "get_project", page: "projects", level: "read", description: "One project by id or slug, including the markdown body" },
  { name: "get_about", page: "about", level: "read", description: "Story paragraphs (EN/ID), career and education entries" },
  { name: "list_media", page: "media", level: "read", description: "Files in the media library with URLs and where they are used" },
  { name: "list_chat_messages", page: "chat", level: "read", description: "Chat room messages, filterable by flagged/pinned/hidden", visitorText: true },
  { name: "list_inbox", page: "inbox", level: "read", description: "Contact form messages (unread, all or archived)", visitorText: true },
  { name: "get_smart_talk", page: "smartTalk", level: "read", description: "Smart Talk system prompt, FAQ, model settings and recent questions", visitorText: true },
  { name: "get_dashboard_stats", page: "home", level: "read", description: "Traffic, chat, inbox, Smart Talk and content totals from the Overview" },
  { name: "update_home", page: "home", level: "write", description: "Change profile and home fields (partial update)" },
  { name: "create_project", page: "projects", level: "write", description: "Create a project as a hidden draft (publish_project makes it live)" },
  { name: "update_project", page: "projects", level: "write", description: "Change fields of a project (partial update)" },
  { name: "update_about", page: "about", level: "write", description: "Replace story paragraphs or create/update a career or education entry" },
  { name: "upload_media", page: "media", level: "write", description: "Add an image or PDF from an https URL or base64 data", openWorld: true },
  { name: "reply_chat", page: "chat", level: "write", description: "Post in the chat room as the author, optionally as a reply", openWorld: true },
  { name: "reply_inbox", page: "inbox", level: "write", description: "Email a reply to a contact form message", openWorld: true },
  { name: "update_smart_talk", page: "smartTalk", level: "write", description: "Change the Smart Talk prompt, FAQ, suggestions or model settings" },
  { name: "update_settings", page: "settings", level: "write", description: "Change SEO, default language, maintenance message or social links" },
  { name: "publish_project", page: "projects", level: "delete", description: "Publish or unpublish a project on the live site" },
  { name: "delete_project", page: "projects", level: "delete", description: "Delete a project and its unused images (confirm: true)" },
  { name: "delete_media", page: "media", level: "delete", description: "Delete a file that nothing uses any more (confirm: true)" },
  { name: "delete_message", page: "chat", level: "delete", description: "Delete a chat message (confirm: true)" },
  { name: "block_user", page: "chat", level: "delete", description: "Block an email from the chat and sign them out (confirm: true)" },
  { name: "toggle_maintenance", page: "settings", level: "delete", description: "Turn the visitor-facing maintenance page on or off" },
];

export const canUse = (permissions: McpPermissions, tool: McpToolInfo) => !!permissions[tool.page]?.[tool.level];
