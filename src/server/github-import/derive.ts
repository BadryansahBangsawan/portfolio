import { z } from "zod";

/** Pure helpers that turn a GitHub repo into portfolio project fields. */

export type GithubRepo = {
  id: number;
  name: string;
  full_name: string;
  html_url: string;
  description: string | null;
  homepage: string | null;
  topics: string[];
  language: string | null;
  fork: boolean;
  archived: boolean;
  private: boolean;
  created_at: string;
  pushed_at: string;
};

export type AiDraft = { title: string; description: string; content: string; category: string };

/** Repos with this topic are always imported. */
export const IMPORT_TOPIC = "portfolio";

/** Repos to import now: not a fork/archived/private/known, and tagged or newer than `newReposSince`. Oldest first. */
export const selectRepos = (repos: GithubRepo[], opts: { known: Set<number>; newReposSince: Date | null }) => {
  const since = opts.newReposSince?.getTime() ?? null;
  return repos
    .filter((r) => !r.fork && !r.archived && !r.private && !opts.known.has(r.id))
    .filter((r) => r.topics.includes(IMPORT_TOPIC) || (since !== null && Date.parse(r.created_at) >= since))
    .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
};

/** A GitHub repo URL in one canonical form (`https://github.com/owner/repo`, lowercase), or null for anything else. */
export const normalizeRepoUrl = (url: string | null): string | null => {
  const m = url?.trim().toLowerCase().match(/^https?:\/\/(?:www\.)?github\.com\/([^/\s?#]+)\/([^/\s?#]+?)(?:\.git)?\/?$/);
  return m ? `https://github.com/${m[1]}/${m[2]}` : null;
};

const capitalize = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);

/** "catat-kerja" → "Catat Kerja". */
export const humanizeRepoName = (name: string) => name.split(/[-_.\s]+/).filter(Boolean).map(capitalize).join(" ");

/** The repo homepage as a demo link, or null when empty, not http(s) or just GitHub. */
export const demoUrl = (homepage: string | null) => {
  const raw = homepage?.trim();
  if (!raw) return null;
  // A scheme other than http(s) (`javascript:`, `mailto:`); "host:8080" is a port, not a scheme.
  if (/^[a-z][a-z0-9+.-]*:(?!\d+(\/|$))/i.test(raw) && !/^https?:\/\//i.test(raw)) return null;
  const url = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    const { hostname } = new URL(url);
    return hostname === "github.com" || hostname.endsWith(".github.com") ? null : url;
  } catch {
    return null;
  }
};

const DEPENDENCY_LABELS: [string[], string][] = [
  [["next"], "Next.js"],
  [["react"], "React"],
  [["vue"], "Vue"],
  [["svelte"], "Svelte"],
  [["astro"], "Astro"],
  [["hono"], "Hono"],
  [["tailwindcss"], "Tailwind CSS"],
  [["drizzle-orm"], "Drizzle"],
  [["prisma", "@prisma/client"], "Prisma"],
  [["@supabase/supabase-js"], "Supabase"],
  [["wrangler", "@opennextjs/cloudflare"], "Cloudflare Workers"],
  [["typescript"], "TypeScript"],
  [["gsap"], "GSAP"],
  [["electron"], "Electron"],
];
const MINOR_LANGUAGES = new Set(["HTML", "CSS", "Shell", "Dockerfile", "Makefile"]);
const MAX_STACKS = 8;

/** Tech labels: known dependencies, then GitHub languages by size, then topics. De-duplicated, max 8. */
export const detectStack = (languages: Record<string, number>, packageJson: unknown, topics: string[]) => {
  const pkg = (packageJson ?? {}) as { dependencies?: object; devDependencies?: object };
  const deps = new Set([...Object.keys(pkg.dependencies ?? {}), ...Object.keys(pkg.devDependencies ?? {})]);
  const fromDeps = DEPENDENCY_LABELS.filter(([names]) => names.some((n) => deps.has(n))).map(([, label]) => label);

  const byBytes = Object.entries(languages)
    .sort((a, b) => b[1] - a[1])
    .map(([name]) => name);
  const major = byBytes.filter((l) => !MINOR_LANGUAGES.has(l));
  const fromLanguages = major.length ? major : byBytes;

  const fromTopics = topics.filter((t) => t !== IMPORT_TOPIC).map((t) => humanizeRepoName(t));

  const seen = new Set<string>();
  return [...fromDeps, ...fromLanguages, ...fromTopics]
    .filter((s) => {
      const key = s.toLowerCase();
      return seen.has(key) ? false : (seen.add(key), true);
    })
    .slice(0, MAX_STACKS);
};

/** Cards clamp to two lines: cut at the last word boundary before 157 and add an ellipsis. */
const clampDescription = (text: string) => {
  const t = text.trim();
  if (t.length <= 160) return t;
  const head = t.slice(0, 157);
  const space = head.lastIndexOf(" ");
  return `${(space > 0 ? head.slice(0, space) : head).trimEnd()}…`;
};

const MAX_CONTENT = 50_000;

/** The balanced `{…}` block (string-aware) starting at `start`, or null. */
const balancedBlock = (text: string, start: number) => {
  let depth = 0;
  let inString = false;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (inString) {
      if (c === "\\") i++;
      else if (c === '"') inString = false;
    } else if (c === '"') inString = true;
    else if (c === "{") depth++;
    else if (c === "}" && --depth === 0) return text.slice(start, i + 1);
  }
  return null;
};

/** The first `{…}` block in `text` that parses as JSON (prose braces are skipped), or undefined. */
const firstJsonObject = (text: string): unknown => {
  for (let start = text.indexOf("{"); start >= 0; start = text.indexOf("{", start + 1)) {
    const block = balancedBlock(text, start);
    if (!block) continue;
    try {
      return JSON.parse(block);
    } catch {
      // Not JSON (e.g. "{the}"): try the next brace.
    }
  }
  return undefined;
};

const DraftShape = z.object({
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().min(10).transform(clampDescription),
  content: z.string().min(1).transform((s) => s.slice(0, MAX_CONTENT)),
  category: z.string().trim().catch("Other"),
});

/** Parse the model's reply (plain or fenced JSON, maybe with prose around it) into a draft, or null. */
export const parseAiDraft = (text: string, categories: string[]): AiDraft | null => {
  const json = firstJsonObject(text);
  if (json === undefined) return null;
  const parsed = DraftShape.safeParse(json);
  if (!parsed.success) return null;
  const { category, ...rest } = parsed.data;
  return { ...rest, category: categories.includes(category) ? category : "Other" };
};

/** A draft built from repo metadata alone, for when the AI call fails. */
export const fallbackDraft = (repo: GithubRepo, readme: string | null): AiDraft => {
  const title = humanizeRepoName(repo.name);
  const own = repo.description?.trim();
  return {
    title,
    description: clampDescription(own && own.length >= 10 ? own : `${title} — a project by Badryansah Bangsawan.`),
    content: (readme ?? "").replace(/^#[ \t][^\n]*\n?/m, "").trim().slice(0, MAX_CONTENT),
    category: "Other",
  };
};

/** `base`, `base-2`, `base-3`, … : the first slug `taken` reports free. */
export const uniqueSlug = async (base: string, taken: (slug: string) => Promise<boolean>) => {
  let slug = base;
  for (let n = 2; await taken(slug); n++) slug = `${base}-${n}`;
  return slug;
};
