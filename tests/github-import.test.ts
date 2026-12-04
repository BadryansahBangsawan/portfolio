import { describe, expect, test } from "bun:test";

import { cronKey } from "@/lib/cron-key";
import {
  demoUrl,
  detectStack,
  fallbackDraft,
  humanizeRepoName,
  normalizeRepoUrl,
  parseAiDraft,
  selectRepos,
  uniqueSlug,
  type GithubRepo,
} from "@/server/github-import/derive";

const repo = (over: Partial<GithubRepo> = {}): GithubRepo => ({
  id: 1,
  name: "catat-kerja",
  full_name: "bb/catat-kerja",
  html_url: "https://github.com/bb/catat-kerja",
  description: null,
  homepage: null,
  topics: ["portfolio"],
  language: "TypeScript",
  fork: false,
  archived: false,
  private: false,
  created_at: "2026-10-01T00:00:00Z",
  pushed_at: "2026-10-02T00:00:00Z",
  ...over,
});

describe("selectRepos", () => {
  test("skips forks, archived, private and known ids", () => {
    const repos = [
      repo({ id: 1 }),
      repo({ id: 2, fork: true }),
      repo({ id: 3, archived: true }),
      repo({ id: 4, private: true }),
      repo({ id: 5 }),
    ];
    const out = selectRepos(repos, { known: new Set([5]), newReposSince: null });
    expect(out.map((r) => r.id)).toEqual([1]);
  });

  test("keeps topic repos and, with newReposSince, repos created after it", () => {
    const plain = repo({ id: 7, topics: [], created_at: "2026-10-01T00:00:00Z" });
    const known = new Set<number>();
    expect(selectRepos([plain], { known, newReposSince: null })).toEqual([]);
    expect(selectRepos([plain], { known, newReposSince: new Date("2026-10-20") })).toEqual([]);
    expect(selectRepos([plain], { known, newReposSince: new Date("2026-09-01") })).toEqual([plain]);
    expect(selectRepos([repo({ id: 8 })], { known, newReposSince: null }).length).toBe(1);
  });

  test("orders oldest first", () => {
    const repos = [
      repo({ id: 1, created_at: "2026-03-01T00:00:00Z" }),
      repo({ id: 2, created_at: "2026-01-01T00:00:00Z" }),
      repo({ id: 3, created_at: "2026-02-01T00:00:00Z" }),
    ];
    const out = selectRepos(repos, { known: new Set(), newReposSince: null });
    expect(out.map((r) => r.id)).toEqual([2, 3, 1]);
  });
});

describe("humanizeRepoName", () => {
  test("title-cases separators", () => {
    expect(humanizeRepoName("catat-kerja")).toBe("Catat Kerja");
    expect(humanizeRepoName("my_cool.app")).toBe("My Cool App");
    expect(humanizeRepoName("BMJ")).toBe("BMJ");
  });
});

describe("demoUrl", () => {
  test("accepts only real http(s) demo sites", () => {
    expect(demoUrl("")).toBeNull();
    expect(demoUrl(null)).toBeNull();
    expect(demoUrl("example.com")).toBe("https://example.com");
    expect(demoUrl("https://github.com/x/y")).toBeNull();
    expect(demoUrl("https://catatkerja.com/")).toBe("https://catatkerja.com/");
    expect(demoUrl("javascript:alert(1)")).toBeNull();
  });
});

describe("detectStack", () => {
  test("maps dependencies, then languages, then topics", () => {
    const pkg = {
      dependencies: { next: "16", tailwindcss: "4", "drizzle-orm": "0.45" },
      devDependencies: { wrangler: "4" },
    };
    const out = detectStack({ TypeScript: 9000, CSS: 500 }, pkg, ["portfolio", "web-app"]);
    expect(out).toEqual(["Next.js", "Tailwind CSS", "Drizzle", "Cloudflare Workers", "TypeScript", "Web App"]);
  });

  test("works without a package.json", () => {
    expect(detectStack({ Python: 10, HTML: 99 }, null, [])).toEqual(["Python"]);
  });

  test("caps the list at 8", () => {
    const langs = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`Lang${i}`, 100 - i]));
    expect(detectStack(langs, null, []).length).toBe(8);
  });
});

describe("normalizeRepoUrl", () => {
  test("lowercases and strips a trailing slash or .git", () => {
    expect(normalizeRepoUrl("https://github.com/Foo/Bar/")).toBe("https://github.com/foo/bar");
    expect(normalizeRepoUrl("https://github.com/foo/bar.git")).toBe("https://github.com/foo/bar");
  });

  test("accepts http and www", () => {
    expect(normalizeRepoUrl("http://www.github.com/foo/bar")).toBe("https://github.com/foo/bar");
  });

  test("rejects other hosts and empty input", () => {
    expect(normalizeRepoUrl("https://gitlab.com/foo/bar")).toBeNull();
    expect(normalizeRepoUrl(null)).toBeNull();
  });
});

describe("parseAiDraft", () => {
  const draft = {
    title: "Catat Kerja",
    description: "A tiny work log for freelancers.",
    content: "## Overview\n\nHello.",
    category: "Web App",
  };
  const cats = ["Web App", "Mobile", "Other"];

  test("parses a fenced JSON reply", () => {
    expect(parseAiDraft("```json\n" + JSON.stringify(draft) + "\n```", cats)).toEqual(draft);
  });

  test("parses prose + JSON + prose", () => {
    expect(parseAiDraft(`Sure! ${JSON.stringify(draft)} Hope that helps.`, cats)).toEqual(draft);
  });

  test("clamps long descriptions to 160 characters ending in an ellipsis", () => {
    const out = parseAiDraft(JSON.stringify({ ...draft, description: "word ".repeat(60) }), cats);
    expect(out).not.toBeNull();
    expect(out!.description.length).toBeLessThanOrEqual(160);
    expect(out!.description.endsWith("…")).toBe(true);
  });

  test("falls back to Other for an unknown category", () => {
    expect(parseAiDraft(JSON.stringify({ ...draft, category: "Nope" }), cats)?.category).toBe("Other");
  });

  test("skips braces in prose before the JSON", () => {
    const reply =
      'Here is {the} JSON: {"title":"Ok App","description":"A tool that does a useful thing.","category":"Web","content":"## Overview\\nx"}';
    expect(parseAiDraft(reply, cats)?.title).toBe("Ok App");
  });

  test("a missing category becomes Other", () => {
    const noCategory: Partial<typeof draft> = { ...draft };
    delete noCategory.category;
    expect(parseAiDraft(JSON.stringify(noCategory), cats)?.category).toBe("Other");
  });

  test("returns null for non-JSON or invalid output", () => {
    expect(parseAiDraft("sorry, I can't", cats)).toBeNull();
    expect(parseAiDraft(JSON.stringify({ ...draft, title: "x" }), cats)).toBeNull();
  });
});

describe("fallbackDraft", () => {
  test("builds a default description when the repo has none", () => {
    const out = fallbackDraft(repo({ description: null }), null);
    expect(out.title).toBe("Catat Kerja");
    expect(out.description).toBe("Catat Kerja — a project by Badryansah Bangsawan.");
    expect(out.content).toBe("");
    expect(out.category).toBe("Other");
  });

  test("strips the README title line", () => {
    const out = fallbackDraft(repo(), "# Catat Kerja\n\nBody text.");
    expect(out.content).toBe("Body text.");
  });
});

describe("uniqueSlug", () => {
  test("returns the first free slug", async () => {
    const taken = new Set(["site", "site-2"]);
    expect(await uniqueSlug("site", async (s) => taken.has(s))).toBe("site-3");
    expect(await uniqueSlug("other", async (s) => taken.has(s))).toBe("other");
  });
});

describe("cronKey", () => {
  test("is a stable 64-char hex HMAC per secret", async () => {
    const a = await cronKey("a");
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(await cronKey("a")).toBe(a);
    expect(await cronKey("b")).not.toBe(a);
  });
});
