import "server-only";

import { getCloudflareContext } from "@opennextjs/cloudflare";

import { githubToken } from "@/lib/env";
import { GITHUB_USERNAME } from "@/server/integrations/github";
import type { GithubRepo } from "@/server/github-import/derive";

const MAX_README = 12_000;

/** GET on the GitHub REST API with the owner's token, retried anonymously when the token is rejected. */
export const githubGet = async (path: string, accept = "application/vnd.github+json") => {
  const token = githubToken(getCloudflareContext().env);
  const request = (authorized: boolean) =>
    fetch(`https://api.github.com${path}`, {
      headers: {
        Accept: accept,
        "User-Agent": "badryansahbangsawan.my.id",
        ...(authorized && token ? { Authorization: `Bearer ${token}` } : {}),
      },
      signal: AbortSignal.timeout(10_000),
    });
  const res = await request(true);
  if (res.status !== 401 || !token) return res;
  // A rejected (stale) token still leaves the public data: retry anonymously.
  console.warn("[github] GitHub token rejected (401), retrying without it");
  return request(false);
};

const ok = async (res: Response) => {
  if (!res.ok) throw new Error(`GitHub ${res.status}`);
  return res;
};

/** The owner's public repos, newest first (first 100). */
export const listPublicRepos = async (): Promise<GithubRepo[]> => {
  const res = await ok(await githubGet(`/users/${GITHUB_USERNAME}/repos?type=owner&sort=created&direction=desc&per_page=100`));
  const repos = (await res.json()) as GithubRepo[];
  if (repos.length === 100) console.warn("[github-import] 100 repos listed: older repos beyond the first page are not considered");
  return repos;
};

/** Bytes of code per language. */
export const repoLanguages = async (fullName: string): Promise<Record<string, number>> => {
  const res = await ok(await githubGet(`/repos/${fullName}/languages`));
  return (await res.json()) as Record<string, number>;
};

/** The repo's root package.json, or null when it has none. */
export const repoPackageJson = async (fullName: string): Promise<unknown | null> => {
  const res = await githubGet(`/repos/${fullName}/contents/package.json`, "application/vnd.github.raw+json");
  if (res.status === 404) return null;
  try {
    return JSON.parse(await (await ok(res)).text());
  } catch (error) {
    if (error instanceof SyntaxError) return null;
    throw error;
  }
};

/** The README as raw text (cut to 12 000 characters), or null when there is none. */
export const repoReadme = async (fullName: string): Promise<string | null> => {
  const res = await githubGet(`/repos/${fullName}/readme`, "application/vnd.github.raw+json");
  if (res.status === 404) return null;
  return (await (await ok(res)).text()).slice(0, MAX_README);
};
