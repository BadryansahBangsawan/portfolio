import "server-only";

import { cached, setCached } from "@/server/cache";
import { GITHUB_USERNAME } from "@/server/integrations/github";
import { githubGet } from "@/server/integrations/github-repos";

/** How far back a push still counts as "working on it now". */
const WINDOW_MS = 24 * 60 * 60 * 1000;
const MAX_COMMITS = 8;

export type CodingCommit = { sha: string; message: string; url: string; at: string };

/**
 * The repo Badry pushed to most recently, if within the last 24 hours. A
 * private repo keeps its name and timing only: no branch, link or messages.
 */
export type NowCoding =
  | {
      isCoding: true;
      private: false;
      repo: string;
      repoUrl: string;
      branch: string;
      pushedAt: string;
      /** Newest first. */
      commits: CodingCommit[];
      /** Commit times in the window (for the 24h track), newest first. */
      times: string[];
    }
  | {
      isCoding: true;
      private: true;
      repo: string;
      pushedAt: string;
      /** Commits in the window. */
      count: number;
      times: string[];
    }
  | { isCoding: false };

/** The repo fields this needs; a push webhook's `repository` has them too. */
export type PushedRepo = { full_name: string; name: string; private: boolean; html_url: string; default_branch: string };
type Repo = PushedRepo & { pushed_at: string | null };

const CACHE_KEY = "github:now-coding:v3";
const CACHE_TTL = 60;

type GithubCommit = {
  sha: string;
  html_url: string;
  commit: { message: string; author: { date: string } | null; committer: { date: string } | null };
};

const firstLine = (message: string) => message.split("\n")[0].trim().slice(0, 140);

/**
 * Repos by latest push. With the owner's token this includes private repos;
 * without one (or a rejected one) only public repos are visible.
 */
const reposByPush = async (): Promise<Repo[]> => {
  const own = await githubGet("/user/repos?affiliation=owner&sort=pushed&direction=desc&per_page=10");
  const res = own.ok ? own : await githubGet(`/users/${GITHUB_USERNAME}/repos?type=owner&sort=pushed&direction=desc&per_page=10`);
  if (!res.ok) throw new Error(`GitHub ${res.status}`);
  return (await res.json()) as Repo[];
};

/** The island's coding state for one repo that was just pushed to. */
const codingFor = async (repo: PushedRepo, pushedAt: string, branch = repo.default_branch): Promise<NowCoding> => {
  const since = Date.now() - WINDOW_MS;
  const commitsRes = await githubGet(
    `/repos/${repo.full_name}/commits?sha=${encodeURIComponent(branch)}&author=${GITHUB_USERNAME}&since=${new Date(since).toISOString()}&per_page=${MAX_COMMITS}`,
  );
  const commits = commitsRes.ok
    ? ((await commitsRes.json()) as GithubCommit[]).map((c) => ({
        sha: c.sha,
        message: firstLine(c.commit.message),
        url: c.html_url,
        at: c.commit.committer?.date ?? c.commit.author?.date ?? pushedAt,
      }))
    : [];
  const times = commits.length ? commits.map((c) => c.at) : [pushedAt];

  if (repo.private) {
    return { isCoding: true, private: true, repo: repo.name, pushedAt, count: commits.length || 1, times };
  }
  return {
    isCoding: true,
    private: false,
    repo: repo.name,
    repoUrl: repo.html_url,
    branch,
    pushedAt: pushedAt,
    commits,
    times,
  };
};

const load = async (): Promise<NowCoding> => {
  // Repo push times update right away, unlike the Events API (which can lag by hours).
  const since = Date.now() - WINDOW_MS;
  const latest = (await reposByPush()).find((r) => r.pushed_at && Date.parse(r.pushed_at) >= since);
  return latest?.pushed_at ? codingFor(latest, latest.pushed_at) : { isCoding: false };
};

/**
 * Called by the push webhook: rebuilds the state from the pushed repo and
 * branch and stores it, so the next poll and the live broadcast agree.
 */
export const refreshNowCoding = async (repo: PushedRepo, pushedAt: string, branch: string): Promise<NowCoding> => {
  const value = await codingFor(repo, pushedAt, branch);
  await setCached(CACHE_KEY, CACHE_TTL, value);
  return value;
};

/** Cached for a minute (webhooks refresh it sooner); GitHub failures read as "not coding". */
export const getNowCoding = async (): Promise<NowCoding> => {
  try {
    return await cached(CACHE_KEY, CACHE_TTL, load);
  } catch (error) {
    console.error("[github] now-coding failed", error instanceof Error ? error.message : error);
    return { isCoding: false };
  }
};
