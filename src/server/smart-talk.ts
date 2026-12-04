import "server-only";

import type { AiMessage } from "@/server/integrations/ai";
import { getCareers, getEducation, getStory } from "@/server/queries/about";
import { getPublishedProjects } from "@/server/queries/projects";
import { getSocialLinks } from "@/server/queries/social";
import { getSetting, type Settings } from "@/server/settings";

const section = (title: string, lines: string[]) => (lines.length ? `## ${title}\n${lines.join("\n")}` : "");

/**
 * Live knowledge from D1 (profile, projects, career, education, links) plus
 * the pinned FAQ.
 */
const buildKnowledge = async (faq: Settings<"smartTalk">["faq"]) => {
  const [profile, projects, careers, education, story, links] = await Promise.all([
    getSetting("profile"),
    getPublishedProjects(),
    getCareers("en"),
    getEducation("en"),
    getStory("en"),
    getSocialLinks(),
  ]);

  return [
    "# Knowledge (authoritative — do not invent anything beyond it)",
    section("Profile", [
      `Name: ${profile.firstName} ${profile.lastName}`,
      `Role: ${profile.currentRole} — ${profile.currentRoleDetail.en}`,
      `Bio: ${profile.bio.en}`,
      `Location: ${profile.location} (${profile.timezoneLabel}); work mode: ${profile.workMode}; focus: ${profile.focus}`,
      `Availability: ${profile.openToWork ? "open to work" : "not currently looking"}`,
      `Email: ${profile.email}`,
    ]),
    section("Story", story),
    section(
      "Projects",
      projects.map(
        (p) =>
          `- ${p.title} (/projects/${p.slug}) — ${p.category}: ${p.description} Stack: ${p.stacks.join(", ")}.${p.linkDemo ? ` Site: ${p.linkDemo}` : ""}`,
      ),
    ),
    section(
      "Career",
      careers.map(
        (c) =>
          `- ${c.position} at ${c.company} (${c.startDate} – ${c.endDate ?? "present"}, ${c.workMode}, ${c.employmentType}). ${c.responsibilities.slice(0, 3).join(" ")}`,
      ),
    ),
    section(
      "Education",
      education.map((e) => `- ${e.school}: ${e.major}, ${e.degree} (${e.startYear} – ${e.endYear ?? "present"})`),
    ),
    section("Links", links.map((l) => `- ${l.name}: ${l.href}`)),
    section("FAQ (always use these answers)", faq.map((f) => `Q: ${f.q}\nA: ${f.a}`)),
  ]
    .filter(Boolean)
    .join("\n\n");
};

/** Admin rules + answer format + knowledge. Plain text, so any OpenAI-compatible model can use it. */
const buildSystemPrompt = async (draft?: Partial<Settings<"smartTalk">>) => {
  const settings = { ...(await getSetting("smartTalk")), ...draft };
  return [
    settings.systemPrompt,
    `Keep answers under about ${settings.maxWords} words. Use short Markdown: bold names, "-" bullets. When pointing to pages of this site, write their paths like /projects, /projects/<slug>, /about, /contact, /dashboard, /chat.`,
    await buildKnowledge(settings.faq),
  ].join("\n\n");
};

/** System prompt + the last few turns of the conversation. */
export const buildMessages = async (history: AiMessage[], draft?: Partial<Settings<"smartTalk">>) => [
  { role: "system" as const, content: await buildSystemPrompt(draft) },
  ...history.filter((m) => m.role !== "system").slice(-10),
];
