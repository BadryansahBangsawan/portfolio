import "server-only";

import { getCloudflareContext } from "@opennextjs/cloudflare";
import { count, sum } from "drizzle-orm";

import { authSecret, githubToken } from "@/lib/env";
import { getDb, schema } from "@/server/db";
import { analyticsConfigured, getTraffic } from "@/server/integrations/cf-analytics";
import { aiGateway } from "@/server/integrations/ai";
import { renderEmail, sendEmail } from "@/server/integrations/email";
import { getContributions } from "@/server/integrations/github";
import { getMonkeytype } from "@/server/integrations/monkeytype";
import { getNowPlaying } from "@/server/integrations/spotify";
import { activeTokenCount } from "@/server/mcp/tokens";
import { getSetting } from "@/server/settings";

export type IntegrationId = "spotify" | "github" | "githubImport" | "monkeytype" | "analytics" | "omniroute" | "cloudflare" | "google" | "email" | "mcp";

export type IntegrationStatus = {
  id: IntegrationId;
  name: string;
  description: string;
  state: "connected" | "attention" | "off";
  detail: string;
  /** Secrets this integration reads, so the UI can show what to set. */
  secrets: string[];
  /** githubImport only: whether untagged new repos import too. */
  newRepos?: boolean;
};

const timed = <T,>(p: Promise<T>, ms = 8000) =>
  Promise.race([p, new Promise<never>((_, reject) => setTimeout(() => reject(new Error("Timed out")), ms))]);

const ago = (iso: string) => {
  const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86_400) return `${Math.round(s / 3600)} h ago`;
  const days = Math.round(s / 86_400);
  return days === 1 ? "1 day ago" : `${days} days ago`;
};

const check = async (id: IntegrationId): Promise<IntegrationStatus> => {
  const { env } = getCloudflareContext();
  const db = getDb();
  switch (id) {
    case "spotify": {
      const res = await timed(getNowPlaying()).catch((e: Error) => ({ ok: false as const, status: 0, message: e.message }));
      const stored = await getSetting("spotify");
      return {
        id,
        name: "Spotify",
        description: "Now playing on Home, top bar & Dashboard",
        state: res.ok ? "connected" : "attention",
        detail: res.ok
          ? res.data.isPlaying
            ? `Live · ${res.data.title} — ${res.data.artist}`
            : `Connected${stored.connectedAt ? ` · reconnected ${new Date(stored.connectedAt).toLocaleDateString("en-GB")}` : ""}`
          : `Not working: ${res.message}`,
        secrets: ["SPOTIFY_CLIENT_ID", "SPOTIFY_CLIENT_SECRET", "SPOTIFY_REFRESH_TOKEN"],
      };
    }
    case "github": {
      const data = await timed(getContributions()).catch(() => null);
      return {
        id,
        name: "GitHub",
        description: "Contributions calendar · @BadryansahBangsawan",
        state: data ? "connected" : "attention",
        detail: data ? `${data.total.toLocaleString()} contributions · ${githubToken(env) ? "GraphQL token" : "public calendar (no token)"}` : "Could not load contributions",
        secrets: ["GITHUB_TOKEN"],
      };
    }
    case "githubImport": {
      const cfg = await getSetting("githubImport");
      const scope = cfg.newReposSince
        ? `Topic portfolio · also new repos since ${new Date(cfg.newReposSince).toLocaleDateString("en-GB")}`
        : "Topic portfolio only";
      const last = cfg.lastRun
        ? ` · last run ${ago(cfg.lastRun.at)}: ${cfg.lastRun.imported} imported, ${cfg.lastRun.errors} errors${cfg.lastRun.failed.length ? ` · failing: ${cfg.lastRun.failed.join(", ")}` : ""}`
        : " · never run";
      return {
        id,
        name: "GitHub → Projects",
        description: "Drafts from repos tagged `portfolio`",
        state: !cfg.enabled ? "off" : cfg.lastRun?.errors ? "attention" : "connected",
        detail: scope + last,
        secrets: [],
        newRepos: Boolean(cfg.newReposSince),
      };
    }
    case "monkeytype": {
      const data = await timed(getMonkeytype()).catch(() => null);
      return {
        id,
        name: "Monkeytype",
        description: "Typing stats & leaderboard",
        state: data ? "connected" : "attention",
        detail: data ? `${data.testsCompleted} tests · best ${data.top ? `${data.top.wpm} wpm (${data.top.mode})` : "—"}` : "Could not load the profile",
        secrets: ["MONKEYTYPE_API_KEY"],
      };
    }
    case "analytics": {
      if (!analyticsConfigured())
        return { id, name: "Cloudflare Web Analytics", description: "Visitors & page views in Overview", state: "off", detail: "Not configured", secrets: ["CF_ANALYTICS_TOKEN", "CF_WEB_ANALYTICS_SITE_TAG", "CF_BEACON_TOKEN"] };
      const days = await timed(getTraffic(7)).catch(() => null);
      return {
        id,
        name: "Cloudflare Web Analytics",
        description: "Visitors & page views in Overview",
        state: days ? "connected" : "attention",
        detail: days ? `Live · ${days.reduce((n, d) => n + d.pageViews, 0).toLocaleString()} views this week · privacy-first, no cookies` : "Query failed — check token scope",
        secrets: ["CF_ANALYTICS_TOKEN", "CF_WEB_ANALYTICS_SITE_TAG", "CF_BEACON_TOKEN"],
      };
    }
    case "omniroute": {
      const g = aiGateway();
      const res = await timed(fetch(`${g.baseUrl}/models`, { headers: g.apiKey ? { Authorization: `Bearer ${g.apiKey}` } : {} })).catch(() => null);
      const [[month]] = await Promise.all([db.select({ n: count() }).from(schema.smartTalkLogs)]);
      return {
        id,
        name: g.name === "xAI" ? "OmniRoute · xAI fallback" : "OmniRoute",
        description: "AI gateway powering Smart Talk & the chat @cs bot",
        state: res?.ok ? "connected" : "attention",
        detail: res?.ok
          ? `Reachable · ${g.model} · ${month.n} conversations logged`
          : `Gateway unreachable (${res?.status ?? "network error"}) at ${new URL(g.baseUrl).host}`,
        secrets: ["OMNIROUTE_BASE_URL", "OMNIROUTE_API_KEY", "OMNIROUTE_MODEL"],
      };
    }
    case "cloudflare": {
      const [[media]] = await Promise.all([db.select({ bytes: sum(schema.media.size), n: count() }).from(schema.media)]);
      const mb = (Number(media.bytes ?? 0) / 1024 / 1024).toFixed(1);
      return {
        id,
        name: "Cloudflare",
        description: "Workers hosting · D1 database · R2 storage",
        state: "connected",
        detail: `${mb} MB in R2 · ${media.n} files`,
        secrets: [],
      };
    }
    case "google":
      return {
        id,
        name: "Google OAuth",
        description: "Sign-in for Chat Room & Admin",
        state: env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && authSecret(env) ? "connected" : "attention",
        detail: `better-auth · callback ${env.BETTER_AUTH_URL || env.SITE_URL}/api/auth/callback/google`,
        secrets: ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "BETTER_AUTH_SECRET", "BETTER_AUTH_URL"],
      };
    case "email": {
      const profile = await getSetting("profile");
      return {
        id,
        name: "Cloudflare Email",
        description: "Contact form, inbox replies & chat reply notifications",
        state: env.EMAIL ? "connected" : "attention",
        detail: env.EMAIL ? `From ${env.EMAIL_FROM} → ${profile.email}` : "send_email binding unavailable here (works on Workers)",
        secrets: ["TURNSTILE_SECRET_KEY"],
      };
    }
    case "mcp": {
      const [active, { enabled }] = await Promise.all([activeTokenCount(), getSetting("mcp")]);
      return {
        id,
        name: "MCP Server",
        description: "Let AI agents read & manage your portfolio",
        state: !enabled ? "attention" : active ? "connected" : "off",
        detail: enabled ? `${active} active ${active === 1 ? "token" : "tokens"}` : "Turned off — clients get 503",
        secrets: [],
      };
    }
  }
};

const INTEGRATIONS: IntegrationId[] = ["spotify", "github", "githubImport", "monkeytype", "analytics", "omniroute", "cloudflare", "google", "email", "mcp"];

export const integrationStatuses = () => Promise.all(INTEGRATIONS.map(check));
export const integrationStatus = (id: IntegrationId) => check(id);

export const sendTestEmail = async () => {
  const profile = await getSetting("profile");
  const ok = await sendEmail({
    to: profile.email,
    subject: "Test email from your portfolio",
    text: "Cloudflare Email Service is working for badryansahbangsawan.my.id.",
    html: renderEmail({ heading: "It works ✓", intro: "Cloudflare Email Service can send mail for your portfolio: contact form, inbox replies and chat notifications." }),
  });
  if (!ok) throw new Error("Sending failed — is the domain onboarded in Email Service?");
  return profile.email;
};
