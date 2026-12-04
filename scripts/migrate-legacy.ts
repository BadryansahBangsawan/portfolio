/**
 * One-shot migration from the legacy Cloudflare deployment to the new schema.
 *
 *   Source: D1 `portfolio` (the database the old worker reads) + every image
 *           it references, downloaded from the live site's /api/assets route.
 *   Target: D1 `DB` (badryansahbangsawan-my-id) + R2 `MEDIA`.
 *
 * Usage:  bun scripts/migrate-legacy.ts --target=local|remote [--dry-run]
 *
 * Re-runnable: target tables are emptied first and R2 puts overwrite.
 * The legacy database is only ever read.
 */
import { $ } from "bun";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const SOURCE_DB = "portfolio";
const TARGET_DB = "DB";
const BUCKET = "badryansahbangsawan-media";
const LIVE = "https://badryansahbangsawan.my.id";
const OWNER_EMAIL = "badryansah99@gmail.com";
const BOT_EMAIL = "cs-bot@badryansahbangsawan.my.id";

const args = new Map(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, "").split("=");
    return [k, v ?? "true"] as const;
  }),
);
const target = args.get("target");
const dryRun = args.has("dry-run");
if (target !== "local" && target !== "remote") {
  console.error("Pass --target=local or --target=remote");
  process.exit(1);
}
const targetFlag = target === "remote" ? "--remote" : "--local";

type Row = Record<string, unknown>;

const readSource = async (sql: string): Promise<Row[]> => {
  const out =
    await $`bunx wrangler d1 execute ${SOURCE_DB} --remote --json --command ${sql}`
      .quiet()
      .text();
  return JSON.parse(out)[0].results as Row[];
};

/* ───────────── value helpers ───────────── */

const q = (v: unknown): string => {
  if (v === null || v === undefined) return "NULL";
  if (typeof v === "boolean") return v ? "1" : "0";
  if (typeof v === "number") return String(v);
  if (typeof v === "object") return q(JSON.stringify(v));
  return `'${String(v).replace(/'/g, "''")}'`;
};
const ms = (iso: unknown) =>
  iso ? new Date(String(iso)).getTime() : Date.now();
const bool = (v: unknown) => v === 1 || v === true || v === "1";
const list = (v: unknown): string[] => {
  if (Array.isArray(v)) return v.map(String);
  try {
    const parsed = JSON.parse(String(v ?? "[]"));
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
};
const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const insert = (table: string, rows: Row[]) =>
  rows.map((r) => {
    const cols = Object.keys(r);
    return `INSERT INTO ${table} (${cols.join(", ")}) VALUES (${cols
      .map((c) => q(r[c]))
      .join(", ")});`;
  });

/* ───────────── media ───────────── */

type MediaRow = {
  key: string;
  folder: string;
  filename: string;
  content_type: string;
  size: number;
  alt: string | null;
  uploaded_by: string;
};
const media = new Map<string, MediaRow>();

/** Copies a legacy asset into R2 and returns its new key (or null if missing). */
const copyAsset = async (
  legacyPath: string | null | undefined,
  folder: string,
  name: string,
  alt: string | null,
): Promise<string | null> => {
  if (!legacyPath) return null;
  const url = legacyPath.startsWith("/")
    ? `${LIVE}${legacyPath}`
    : `${LIVE}/api/assets/${legacyPath}`;
  const res = await fetch(url);
  if (!res.ok) {
    console.warn(`  ! ${url} → ${res.status}, skipped`);
    return null;
  }
  const contentType = res.headers.get("content-type") ?? "image/png";
  const ext =
    legacyPath.split(".").pop()?.toLowerCase() ??
    contentType.split("/").pop() ??
    "bin";
  const key = `${folder}/${slugify(name)}.${ext}`;
  if (media.has(key)) return key;

  const body = new Uint8Array(await res.arrayBuffer());
  media.set(key, {
    key,
    folder,
    filename: key.split("/").pop()!,
    content_type: contentType,
    size: body.byteLength,
    alt,
    uploaded_by: "migration",
  });
  if (!dryRun) {
    const file = join(workDir, key.replace(/\//g, "__"));
    await writeFile(file, body);
    await $`bunx wrangler r2 object put ${`${BUCKET}/${key}`} --file ${file} --content-type ${contentType} ${targetFlag}`.quiet();
  }
  console.log(`  ✓ ${key} (${(body.byteLength / 1024).toFixed(0)} KB)`);
  return key;
};

/* ───────────── run ───────────── */

const workDir = await mkdtemp(join(tmpdir(), "bb-migrate-"));
console.log(`Migrating ${SOURCE_DB} → ${TARGET_DB} (${target})${dryRun ? " [dry run]" : ""}`);

// Categories are not stored in the legacy DB; these come from the design.
const CATEGORY: Record<string, string> = {
  "mts-darussalam": "Education",
  "grab-and-ship": "E-commerce",
  "saoraja-cafe-resto": "Hospitality",
  "um-ptkin-2026": "Education",
  lkps: "Education / Training",
};

console.log("Projects");
const projects = await readSource("SELECT * FROM projects ORDER BY id");
const projectRows: Row[] = [];
for (const [i, p] of projects.entries()) {
  const slug = slugify(String(p.slug));
  projectRows.push({
    id: p.id,
    slug,
    title: p.title,
    description: p.description,
    category: CATEGORY[slug] ?? "Other",
    stacks: list(p.stacks),
    link_demo: p.link_demo || null,
    link_github: p.link_github || null,
    content: p.content || null,
    cover_key: await copyAsset(
      p.image_path as string,
      "projects",
      slug,
      `Homepage of ${p.title}`,
    ),
    gallery: [],
    is_visible: bool(p.is_show),
    is_featured: bool(p.is_featured),
    is_draft: false,
    sort_order: i + 1,
    created_at: ms(p.created_at),
    updated_at: ms(p.updated_at),
  });
}

console.log("About");
const story = (
  await readSource("SELECT * FROM about_story_blocks ORDER BY locale, sort_order, id")
).map((s) => ({
  id: s.id,
  locale: s.locale,
  paragraph: s.paragraph,
  sort_order: s.sort_order,
  is_visible: bool(s.is_show),
  created_at: ms(s.created_at),
  updated_at: ms(s.updated_at),
}));

const careerRows: Row[] = [];
for (const c of await readSource("SELECT * FROM about_careers ORDER BY sort_order, id")) {
  careerRows.push({
    id: c.id,
    position_en: c.position_en,
    position_id: c.position_id,
    company: c.company_en,
    industry_en: c.industry_en,
    industry_id: c.industry_id,
    employment_type_en: c.type_en,
    employment_type_id: c.type_id,
    work_mode: c.location_type,
    location_en: c.location_en,
    location_id: c.location_id,
    start_date: c.start_date,
    end_date: c.end_date || null,
    link: c.link || null,
    logo_key: await copyAsset(c.logo_path as string, "logos", String(c.company_en), `${c.company_en} logo`),
    responsibilities_en: list(c.responsibilities_en),
    responsibilities_id: list(c.responsibilities_id),
    lessons_en: list(c.lessons_learned_en),
    lessons_id: list(c.lessons_learned_id),
    impact_en: list(c.impact_en),
    impact_id: list(c.impact_id),
    sort_order: c.sort_order,
    is_visible: bool(c.is_show),
    created_at: ms(c.created_at),
    updated_at: ms(c.updated_at),
  });
}

const educationRows: Row[] = [];
for (const e of await readSource("SELECT * FROM about_education ORDER BY sort_order, id")) {
  educationRows.push({
    id: e.id,
    school: e.school_en,
    major_en: e.major_en,
    major_id: e.major_id,
    degree_en: e.degree_en,
    degree_id: e.degree_id,
    location_en: e.location_en,
    location_id: e.location_id,
    gpa: e.gpa || null,
    start_year: e.start_year,
    end_year: e.end_year || null,
    link: e.link || null,
    logo_key: await copyAsset(e.logo_path as string, "logos", String(e.school_en), `${e.school_en} logo`),
    sort_order: e.sort_order,
    is_visible: bool(e.is_show),
    created_at: ms(e.created_at),
    updated_at: ms(e.updated_at),
  });
}

console.log("Social links");
const HANDLE: Record<string, (href: string) => string> = {
  email: (h) => h.replace(/^mailto:/, ""),
  instagram: (h) => `@${h.split("/").filter(Boolean).pop()}`,
  linkedin: (h) => `in/${h.split("/").filter(Boolean).pop()?.replace(/-[0-9a-f]{6,}$/, "")}`,
  github: (h) => `@${h.split("/").filter(Boolean).pop()}`,
};
const social = (await readSource("SELECT * FROM contact_social_links ORDER BY sort_order, id"))
  .map((s): Row & { name: string } => ({ ...s, name: s.name === "gmail" ? "email" : String(s.name) }))
  .filter((s) => s.name in HANDLE) // TikTok was dropped from the site
  .map((s, i) => ({
    id: s.id,
    name: s.name,
    handle: HANDLE[s.name](String(s.href)),
    href: s.href,
    is_visible: bool(s.is_show),
    sort_order: i + 1,
    created_at: ms(s.created_at),
    updated_at: ms(s.updated_at),
  }));

console.log("Chat messages");
const chat = (await readSource("SELECT * FROM messages ORDER BY created_at")).map((m) => {
  const email = String(m.email).toLowerCase();
  return {
    id: m.id,
    name: m.name,
    email,
    image: m.image || null,
    message: m.message,
    reply_to_name: bool(m.is_reply) ? m.reply_to || null : null,
    is_author: email === OWNER_EMAIL,
    is_bot: email === BOT_EMAIL,
    status: bool(m.is_show) ? "visible" : "hidden",
    created_at: ms(m.created_at),
  };
});

console.log("Smart Talk leads → inbox");
const inbox = (await readSource("SELECT * FROM smart_talk_leads ORDER BY id")).map((l) => ({
  name: l.name || "Smart Talk visitor",
  email: l.email || "",
  subject: "Smart Talk lead",
  message: [l.message, l.conversation_summary && `\n\nSummary: ${l.conversation_summary}`]
    .filter(Boolean)
    .join(""),
  status: l.status === "archived" ? "archived" : "unread",
  created_at: ms(l.created_at),
}));

const mediaRows = [...media.values()].map((m) => ({
  ...m,
  created_at: Date.now(),
  updated_at: Date.now(),
}));

const TABLES = [
  "projects",
  "story_blocks",
  "careers",
  "education",
  "social_links",
  "chat_messages",
  "inbox_replies",
  "inbox_messages",
  "media",
];
const sql = [
  ...TABLES.map((t) => `DELETE FROM ${t};`),
  ...insert("projects", projectRows),
  ...insert("story_blocks", story),
  ...insert("careers", careerRows),
  ...insert("education", educationRows),
  ...insert("social_links", social),
  ...insert("chat_messages", chat),
  ...insert("inbox_messages", inbox),
  ...insert("media", mediaRows),
  `INSERT INTO activity_log (actor, action, target) VALUES ('migration', 'Imported legacy content', ${q(
    `${projectRows.length} projects, ${chat.length} chat messages, ${mediaRows.length} files`,
  )});`,
].join("\n");

const sqlFile = join(workDir, "import.sql");
await writeFile(sqlFile, sql);

const counts = {
  projects: projectRows.length,
  story_blocks: story.length,
  careers: careerRows.length,
  education: educationRows.length,
  social_links: social.length,
  chat_messages: chat.length,
  inbox_messages: inbox.length,
  media: mediaRows.length,
};
console.table(counts);

if (dryRun) {
  console.log(`Dry run: SQL written to ${sqlFile}`);
  process.exit(0);
}

await $`bunx wrangler d1 execute ${TARGET_DB} ${targetFlag} --file ${sqlFile} --yes`.quiet();

// Verify row counts in the target match what was generated. D1 caps
// compound SELECTs, so count with scalar subqueries in a single row.
const countSql = `SELECT ${Object.keys(counts)
  .map((t) => `(SELECT COUNT(*) FROM ${t}) AS ${t}`)
  .join(", ")}`;
const out =
  await $`bunx wrangler d1 execute ${TARGET_DB} ${targetFlag} --json --command ${countSql}`
    .quiet()
    .text();
const actual = JSON.parse(out)[0].results[0] as Record<string, number>;
const mismatches = Object.entries(counts).filter(([t, c]) => actual[t] !== c);
if (mismatches.length) {
  console.error("Row count mismatch:", mismatches, actual);
  process.exit(1);
}
console.log(`Done. All row counts match in ${target} D1.`);
