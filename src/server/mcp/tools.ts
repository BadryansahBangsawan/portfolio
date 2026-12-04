import "server-only";

import { asc, eq } from "drizzle-orm";
import { z } from "zod";

import { MCP_PAGES, type McpPermissions } from "@/lib/mcp";
import { AboutError, CareerInput, EducationInput, StoryInput, createCareer, createEducation, getAboutAdmin, saveStory, updateCareer, updateEducation } from "@/server/admin/about";
import { blockUser, listChatAdmin, moderateDelete, replyAsAuthor } from "@/server/admin/chat";
import { listInbox, replyToInbox } from "@/server/admin/inbox";
import { MEDIA_FOLDERS, MediaError, deleteMedia, listMedia, uploadMedia } from "@/server/admin/media";
import { getOverview } from "@/server/admin/overview";
import { ProjectError, ProjectInput, createProject, deleteProject, getProjectAdmin, listProjectsAdmin, slugify, updateProject } from "@/server/admin/projects";
import { SocialLinkInput, saveSeo, saveSiteOptions, saveSocialLinks } from "@/server/admin/settings";
import { listSmartTalkLogs, saveSmartTalk } from "@/server/admin/smart-talk";
import type { SessionUser } from "@/server/auth/session";
import { ChatError } from "@/server/chat";
import { getDb, schema } from "@/server/db";
import { getSetting, setSetting, settingsSchemas } from "@/server/settings";

export type ToolContext = { actor: SessionUser; tokenName: string; permissions: McpPermissions };
type ToolResult = { data: unknown; target?: string | null; status?: number; activity?: string };

type ToolDef<S extends z.ZodType> = {
  input: S;
  run: (args: z.output<S>, ctx: ToolContext) => Promise<ToolResult>;
};
const tool = <S extends z.ZodType>(input: S, run: ToolDef<S>["run"]) => ({ input, run }) as ToolDef<z.ZodType>;

/**
 * Optional version of an object schema with its defaults removed, so a
 * partial update only touches the fields the agent actually sent (zod 4's
 * `.partial()` would fill every missing field with its default).
 */
const patchOf = <T extends z.ZodRawShape>(schema: z.ZodObject<T>) =>
  z.object(
    Object.fromEntries(
      Object.entries(schema.shape).map(([key, field]) => [key, ((field instanceof z.ZodDefault ? field.unwrap() : field) as z.ZodType).optional()]),
    ) as { [K in keyof T]: z.ZodOptional<z.ZodType<z.input<T[K]>>> },
  );

const confirm = z.literal(true).describe("Must be true: confirms this cannot be undone");
/** Project fields a write token may set; going live is publish_project (delete level). */
const ProjectEdit = patchOf(ProjectInput.omit({ isVisible: true, isDraft: true }));
const projectRef = z.union([z.number().int(), z.string().min(1)]).describe("Project id or slug");

const findProject = async (ref: number | string) => {
  const project = await getProjectAdmin(ref);
  if (!project) throw new ProjectError("Project not found");
  return project;
};

/** Project list rows without the (long) markdown body. */
const summary = ({ content, ...p }: Awaited<ReturnType<typeof findProject>>) => ({ ...p, hasContent: !!content });

const MAX_UPLOAD = 15 * 1024 * 1024;

export const TOOL_DEFS: Record<string, ToolDef<z.ZodType>> = {
  get_site: tool(z.object({}), async () => {
    const [seo, site, social] = await Promise.all([
      getSetting("seo"),
      getSetting("site"),
      getDb().select().from(schema.socialLinks).orderBy(asc(schema.socialLinks.sortOrder)),
    ]);
    return { data: { seo, site, socialLinks: social.map(({ name, handle, href, isVisible }) => ({ name, handle, href, isVisible })) } };
  }),

  get_home: tool(z.object({}), async () => {
    const [profile, home] = await Promise.all([getSetting("profile"), getSetting("home")]);
    return { data: { profile, home } };
  }),

  list_projects: tool(
    z.object({
      filter: z.enum(["all", "visible", "hidden", "featured", "drafts"]).default("all"),
      query: z.string().max(80).optional().describe("Search title or slug"),
    }),
    async ({ filter, query }) => ({ data: (await listProjectsAdmin({ filter, query })).map(summary) }),
  ),

  get_project: tool(z.object({ project: projectRef }), async ({ project }) => {
    const p = await findProject(project);
    return { data: p, target: p.slug };
  }),

  get_about: tool(z.object({}), async () => ({ data: await getAboutAdmin() })),

  list_media: tool(
    z.object({ folder: z.enum(MEDIA_FOLDERS).optional(), query: z.string().max(80).optional() }),
    async ({ folder, query }) => ({ data: await listMedia({ folder, query }) }),
  ),

  list_chat_messages: tool(
    z.object({
      filter: z.enum(["all", "flagged", "pinned", "hidden"]).default("all"),
      query: z.string().max(80).optional(),
      limit: z.number().int().min(1).max(200).default(50),
    }),
    async ({ filter, query, limit }) => ({ data: (await listChatAdmin({ filter, query })).slice(0, limit) }),
  ),

  list_inbox: tool(
    z.object({ filter: z.enum(["unread", "all", "archived"]).default("unread"), query: z.string().max(80).optional() }),
    async ({ filter, query }) => ({ data: await listInbox({ filter, query }) }),
  ),

  get_smart_talk: tool(z.object({ recentQuestions: z.number().int().min(0).max(50).default(10) }), async ({ recentQuestions }) => ({
    data: { settings: await getSetting("smartTalk"), recent: recentQuestions ? await listSmartTalkLogs(recentQuestions) : [] },
  })),

  get_dashboard_stats: tool(z.object({ range: z.union([z.literal(7), z.literal(14), z.literal(30)]).default(7).describe("Days of traffic") }), async ({ range }, { permissions }) => {
    const { attention, activity, ...overview } = await getOverview(range);
    // Inbox and chat notes name visitors, GitHub notes name draft projects, and the
    // activity log spans every page, so a token only sees what its read permissions already cover.
    const hidden = new Set([!permissions.inbox.read && "inbox", !permissions.chat.read && "chat", !permissions.projects.read && "github"]);
    return {
      data: {
        ...overview,
        attention: attention.filter((a) => !hidden.has(a.kind)),
        activity: MCP_PAGES.every((pg) => permissions[pg.id].read) ? activity : [],
      },
    };
  }),

  update_home: tool(
    z.object({
      // The contact address receives every inbox notification, so it stays an
      // admin-panel-only change rather than something a home:write token can redirect.
      profile: patchOf(settingsSchemas.profile.omit({ email: true })).optional(),
      home: patchOf(settingsSchemas.home).optional(),
    }),
    async ({ profile, home }) => {
      const [p, h] = await Promise.all([
        profile ? setSetting("profile", { ...(await getSetting("profile")), ...profile }) : getSetting("profile"),
        home ? setSetting("home", { ...(await getSetting("home")), ...home }) : getSetting("home"),
      ]);
      return { data: { profile: p, home: h }, activity: "Updated Home & Profile" };
    },
  ),

  create_project: tool(
    ProjectEdit.extend({ title: z.string().min(2).max(120), description: z.string().min(10).max(1000) }),
    async (input) => {
      const p = await createProject({ ...input, slug: input.slug ?? slugify(input.title), isVisible: false, isDraft: true });
      return { data: p, target: p.slug, status: 201, activity: "Created project" };
    },
  ),

  update_project: tool(z.object({ project: projectRef, changes: ProjectEdit }), async ({ project, changes }) => {
    const current = await findProject(project);
    const p = await updateProject(current.id, changes);
    return { data: p, target: p.slug, activity: "Updated project" };
  }),

  update_about: tool(
    z.discriminatedUnion("section", [
      StoryInput.extend({ section: z.literal("story") }).describe("Replaces every story paragraph of one language"),
      z.object({ section: z.literal("career"), id: z.number().int().optional().describe("Omit to create a new entry"), data: patchOf(CareerInput) }),
      z.object({ section: z.literal("education"), id: z.number().int().optional().describe("Omit to create a new entry"), data: patchOf(EducationInput) }),
    ]),
    async (input) => {
      if (input.section === "story") {
        const n = await saveStory(input);
        return { data: { paragraphs: n }, target: `story/${input.locale}`, activity: "Updated story" };
      }
      if (input.section === "career") {
        const row = input.id ? await updateCareer(input.id, input.data) : await createCareer(input.data as CareerInput);
        return { data: row, target: row.company, status: input.id ? 200 : 201, activity: input.id ? "Updated career entry" : "Added career entry" };
      }
      const row = input.id ? await updateEducation(input.id, input.data) : await createEducation(input.data as EducationInput);
      return { data: row, target: row.school, status: input.id ? 200 : 201, activity: input.id ? "Updated education entry" : "Added education entry" };
    },
  ),

  upload_media: tool(
    z
      .object({
        url: z.url({ protocol: /^https$/ }).optional().describe("Public https URL to copy the file from"),
        base64: z.string().max(Math.ceil((MAX_UPLOAD * 4) / 3)).optional().describe("File content as base64 (no data: prefix)"),
        filename: z.string().min(1).max(120),
        contentType: z.string().max(80).optional().describe("Needed with base64, e.g. image/png"),
        folder: z.enum(MEDIA_FOLDERS).default("other"),
        alt: z.string().max(300).optional(),
      })
      .refine((v) => !!v.url !== !!v.base64, "Send either url or base64"),
    async ({ url, base64, filename, contentType, folder, alt }, { actor }) => {
      let bytes: Uint8Array<ArrayBuffer>;
      let type = contentType ?? "";
      if (url) {
        const res = await fetch(url, { redirect: "follow" });
        if (!res.ok) throw new MediaError(`Could not download the file (${res.status})`);
        if (Number(res.headers.get("content-length") ?? 0) > MAX_UPLOAD) throw new MediaError("File too large");
        bytes = new Uint8Array(await res.arrayBuffer());
        type = contentType ?? res.headers.get("content-type")?.split(";")[0] ?? "";
      } else {
        bytes = Uint8Array.from(atob(base64!), (c) => c.charCodeAt(0));
      }
      const item = await uploadMedia(new File([bytes], filename, { type }), folder, actor.name, alt);
      return { data: item, target: filename, status: 201, activity: "Uploaded media" };
    },
  ),

  reply_chat: tool(
    z.object({ message: z.string().trim().min(1).max(1000), replyTo: z.string().optional().describe("Chat message id to reply to") }),
    async ({ message, replyTo }, { actor }) => ({ data: await replyAsAuthor(actor, message, replyTo), target: replyTo ?? null, status: 201 }),
  ),

  reply_inbox: tool(z.object({ id: z.number().int(), body: z.string().trim().min(1).max(5000) }), async ({ id, body }, { actor }) => ({
    data: await replyToInbox(id, body, actor.name),
    target: `#${id}`,
    status: 201,
    activity: "Replied to inbox message",
  })),

  update_smart_talk: tool(patchOf(settingsSchemas.smartTalk), async (changes) => ({
    data: await saveSmartTalk({ ...(await getSetting("smartTalk")), ...changes }),
    activity: "Updated Smart Talk",
  })),

  update_settings: tool(
    z.object({
      seo: patchOf(settingsSchemas.seo).optional(),
      defaultLocale: z.enum(["en", "id"]).optional(),
      maintenanceMessage: z.object({ en: z.string().max(200), id: z.string().max(200) }).optional(),
      socialLinks: z.array(SocialLinkInput).optional().describe("Replaces the whole list; array order is display order"),
    }),
    async ({ seo, defaultLocale, maintenanceMessage, socialLinks }) => {
      if (seo) await saveSeo({ ...(await getSetting("seo")), ...seo });
      if (defaultLocale || maintenanceMessage) await saveSiteOptions({ ...(defaultLocale && { defaultLocale }), ...(maintenanceMessage && { maintenanceMessage }) });
      if (socialLinks) await saveSocialLinks(socialLinks);
      return { data: { ok: true }, activity: "Updated settings" };
    },
  ),

  publish_project: tool(z.object({ project: projectRef, published: z.boolean().default(true) }), async ({ project, published }) => {
    const current = await findProject(project);
    const p = await updateProject(current.id, published ? { isVisible: true, isDraft: false } : { isVisible: false });
    return { data: summary(p), target: p.slug, activity: published ? "Published project" : "Unpublished project" };
  }),

  delete_project: tool(z.object({ project: projectRef, confirm }), async ({ project }) => {
    const p = await deleteProject((await findProject(project)).id);
    return { data: { deleted: p.slug }, target: p.slug, activity: "Deleted project" };
  }),

  delete_media: tool(z.object({ id: z.number().int(), confirm }), async ({ id }) => {
    const row = await deleteMedia(id);
    return { data: { deleted: row.key }, target: row.filename, activity: "Deleted media" };
  }),

  delete_message: tool(z.object({ id: z.string().min(1), confirm }), async ({ id }, { actor }) => {
    await moderateDelete(actor, id);
    return { data: { deleted: id }, target: id, activity: "Deleted chat message" };
  }),

  block_user: tool(
    z.object({ email: z.email(), reason: z.string().max(200).optional(), hideMessages: z.boolean().default(false), confirm }),
    async ({ email, reason, hideMessages }, { tokenName }) => {
      await blockUser(email, `MCP · ${tokenName}`, { reason, hideMessages });
      return { data: { blocked: email.toLowerCase() }, target: email, activity: "Blocked chat user" };
    },
  ),

  toggle_maintenance: tool(z.object({ enabled: z.boolean() }), async ({ enabled }) => {
    await saveSiteOptions({ maintenance: enabled });
    return { data: { maintenance: enabled }, activity: enabled ? "Turned on maintenance mode" : "Turned off maintenance mode" };
  }),
};

/** Errors whose message is safe and useful to show the agent. */
const DOMAIN_ERRORS = [ProjectError, AboutError, MediaError, ChatError];

export const describeError = (error: unknown): { status: number; message: string } => {
  if (error instanceof z.ZodError) return { status: 400, message: z.prettifyError(error) };
  if (error instanceof Error && /not found/i.test(error.message)) return { status: 404, message: error.message };
  if (DOMAIN_ERRORS.some((E) => error instanceof E)) return { status: 409, message: (error as Error).message };
  if (error instanceof Error && error.constructor === Error && !/D1_|SQLITE/.test(error.message)) return { status: 422, message: error.message };
  console.error("[mcp]", error);
  return { status: 500, message: "Internal error" };
};

/** Owner identity the token acts as (chat replies, inbox replies, uploads). */
export const actorFor = async (createdBy: string): Promise<SessionUser> => {
  const user = await getDb().query.user.findFirst({ where: eq(schema.user.email, createdBy) });
  const profile = await getSetting("profile");
  return {
    id: user?.id ?? `mcp:${createdBy}`,
    name: user?.name ?? `${profile.firstName} ${profile.lastName}`,
    email: createdBy,
    image: user?.image ?? null,
    isAdmin: true,
  };
};
