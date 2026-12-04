import { sql } from "drizzle-orm";
import {
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
} from "drizzle-orm/sqlite-core";

import type { McpPermissions } from "@/lib/mcp";

const timestamps = {
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .default(sql`(unixepoch() * 1000)`)
    .$onUpdate(() => new Date()),
};

const bool = (name: string, fallback: boolean) =>
  integer(name, { mode: "boolean" }).notNull().default(fallback);

const jsonList = (name: string) =>
  text(name, { mode: "json" }).$type<string[]>().notNull().default(sql`'[]'`);

/* ───────────────────────── Content ───────────────────────── */

export const projects = sqliteTable(
  "projects",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    category: text("category").notNull().default("Other"),
    type: text("type"),
    stacks: jsonList("stacks"),
    linkDemo: text("link_demo"),
    linkGithub: text("link_github"),
    content: text("content"),
    coverKey: text("cover_key"),
    gallery: jsonList("gallery"),
    isVisible: bool("is_visible", true),
    isFeatured: bool("is_featured", false),
    isDraft: bool("is_draft", false),
    sortOrder: integer("sort_order").notNull().default(0),
    ...timestamps,
  },
  (t) => [index("projects_order_idx").on(t.sortOrder, t.id)],
);

/** GitHub repos already turned into a project; a row stays after the project is deleted so it is never re-imported. */
export const githubImports = sqliteTable("github_imports", {
  repoId: integer("repo_id").primaryKey(),
  fullName: text("full_name").notNull(),
  projectId: integer("project_id").references(() => projects.id, { onDelete: "set null" }),
  importedAt: integer("imported_at", { mode: "timestamp_ms" })
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
});

export const storyBlocks = sqliteTable(
  "story_blocks",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    locale: text("locale", { enum: ["en", "id"] }).notNull(),
    paragraph: text("paragraph").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    isVisible: bool("is_visible", true),
    ...timestamps,
  },
  (t) => [index("story_locale_order_idx").on(t.locale, t.sortOrder)],
);

export const careers = sqliteTable(
  "careers",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    positionEn: text("position_en").notNull(),
    positionId: text("position_id").notNull(),
    company: text("company").notNull(),
    industryEn: text("industry_en"),
    industryId: text("industry_id"),
    employmentTypeEn: text("employment_type_en").notNull(),
    employmentTypeId: text("employment_type_id").notNull(),
    workMode: text("work_mode").notNull(),
    locationEn: text("location_en").notNull(),
    locationId: text("location_id").notNull(),
    startDate: text("start_date").notNull(),
    endDate: text("end_date"),
    link: text("link"),
    logoKey: text("logo_key"),
    responsibilitiesEn: jsonList("responsibilities_en"),
    responsibilitiesId: jsonList("responsibilities_id"),
    lessonsEn: jsonList("lessons_en"),
    lessonsId: jsonList("lessons_id"),
    impactEn: jsonList("impact_en"),
    impactId: jsonList("impact_id"),
    sortOrder: integer("sort_order").notNull().default(0),
    isVisible: bool("is_visible", true),
    ...timestamps,
  },
  (t) => [index("careers_order_idx").on(t.sortOrder, t.id)],
);

export const education = sqliteTable(
  "education",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    school: text("school").notNull(),
    majorEn: text("major_en").notNull(),
    majorId: text("major_id").notNull(),
    degreeEn: text("degree_en").notNull(),
    degreeId: text("degree_id").notNull(),
    locationEn: text("location_en").notNull(),
    locationId: text("location_id").notNull(),
    gpa: text("gpa"),
    startYear: integer("start_year").notNull(),
    endYear: integer("end_year"),
    link: text("link"),
    logoKey: text("logo_key"),
    sortOrder: integer("sort_order").notNull().default(0),
    isVisible: bool("is_visible", true),
    ...timestamps,
  },
  (t) => [index("education_order_idx").on(t.sortOrder, t.id)],
);

export const socialLinks = sqliteTable(
  "social_links",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    name: text("name").notNull().unique(),
    handle: text("handle"),
    href: text("href").notNull(),
    isVisible: bool("is_visible", true),
    sortOrder: integer("sort_order").notNull().default(0),
    ...timestamps,
  },
  (t) => [index("social_order_idx").on(t.sortOrder, t.id)],
);

/** Site-wide JSON documents (home, profile, seo, site options, smart talk…), validated with zod per key. */
export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value", { mode: "json" }).notNull(),
  updatedAt: timestamps.updatedAt,
});

export const media = sqliteTable(
  "media",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    key: text("key").notNull().unique(),
    folder: text("folder").notNull().default("other"),
    filename: text("filename").notNull(),
    contentType: text("content_type").notNull(),
    size: integer("size").notNull(),
    width: integer("width"),
    height: integer("height"),
    alt: text("alt"),
    uploadedBy: text("uploaded_by"),
    ...timestamps,
  },
  (t) => [index("media_folder_idx").on(t.folder, t.createdAt)],
);

/* ───────────────────────── Engagement ───────────────────────── */

export const chatMessages = sqliteTable(
  "chat_messages",
  {
    id: text("id").primaryKey(),
    userId: text("user_id"),
    name: text("name").notNull(),
    email: text("email").notNull(),
    image: text("image"),
    message: text("message").notNull(),
    replyToId: text("reply_to_id"),
    replyToName: text("reply_to_name"),
    replyToExcerpt: text("reply_to_excerpt"),
    isAuthor: bool("is_author", false),
    isBot: bool("is_bot", false),
    status: text("status", { enum: ["visible", "hidden", "flagged"] })
      .notNull()
      .default("visible"),
    flagReason: text("flag_reason"),
    isPinned: bool("is_pinned", false),
    createdAt: timestamps.createdAt,
  },
  (t) => [
    index("chat_created_idx").on(t.createdAt),
    index("chat_email_idx").on(t.email),
  ],
);

export const chatReactions = sqliteTable(
  "chat_reactions",
  {
    messageId: text("message_id")
      .notNull()
      .references(() => chatMessages.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    emoji: text("emoji").notNull(),
    createdAt: timestamps.createdAt,
  },
  (t) => [primaryKey({ columns: [t.messageId, t.email, t.emoji] })],
);

export const chatBlocks = sqliteTable("chat_blocks", {
  email: text("email").primaryKey(),
  reason: text("reason"),
  blockedBy: text("blocked_by"),
  createdAt: timestamps.createdAt,
});

export const inboxMessages = sqliteTable(
  "inbox_messages",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    name: text("name").notNull(),
    email: text("email").notNull(),
    subject: text("subject"),
    message: text("message").notNull(),
    status: text("status", { enum: ["unread", "read", "archived"] })
      .notNull()
      .default("unread"),
    createdAt: timestamps.createdAt,
  },
  (t) => [index("inbox_status_idx").on(t.status, t.createdAt)],
);

export const inboxReplies = sqliteTable("inbox_replies", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  inboxId: integer("inbox_id")
    .notNull()
    .references(() => inboxMessages.id, { onDelete: "cascade" }),
  body: text("body").notNull(),
  sentBy: text("sent_by").notNull(),
  createdAt: timestamps.createdAt,
});

export const smartTalkLogs = sqliteTable(
  "smart_talk_logs",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    sessionId: text("session_id").notNull(),
    locale: text("locale"),
    question: text("question").notNull(),
    answer: text("answer"),
    latencyMs: integer("latency_ms"),
    feedback: integer("feedback"),
    source: text("source", { enum: ["smart-talk", "chat-bot", "playground"] })
      .notNull()
      .default("smart-talk"),
    createdAt: timestamps.createdAt,
  },
  (t) => [index("smart_talk_created_idx").on(t.createdAt)],
);

/* ───────────────────────── System ───────────────────────── */

/** Human-readable audit trail for the admin Overview ("You updated project …"). */
export const activityLog = sqliteTable(
  "activity_log",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    actor: text("actor").notNull(),
    action: text("action").notNull(),
    target: text("target"),
    createdAt: timestamps.createdAt,
  },
  (t) => [index("activity_created_idx").on(t.createdAt)],
);


export const mcpTokens = sqliteTable("mcp_tokens", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  tokenHash: text("token_hash").notNull().unique(),
  tokenPrefix: text("token_prefix").notNull(),
  tokenLast4: text("token_last4").notNull(),
  permissions: text("permissions", { mode: "json" })
    .$type<McpPermissions>()
    .notNull(),
  createdBy: text("created_by").notNull(),
  createdAt: timestamps.createdAt,
  expiresAt: integer("expires_at", { mode: "timestamp_ms" }),
  lastUsedAt: integer("last_used_at", { mode: "timestamp_ms" }),
  revokedAt: integer("revoked_at", { mode: "timestamp_ms" }),
});

export const mcpCalls = sqliteTable(
  "mcp_calls",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    tokenId: integer("token_id").references(() => mcpTokens.id, {
      onDelete: "set null",
    }),
    tokenName: text("token_name").notNull(),
    tool: text("tool").notNull(),
    target: text("target"),
    status: integer("status").notNull(),
    message: text("message"),
    durationMs: integer("duration_ms"),
    createdAt: timestamps.createdAt,
  },
  (t) => [index("mcp_calls_created_idx").on(t.createdAt)],
);

export * from "./auth-schema";
