"use server";

import { adminAction } from "@/server/admin/guard";
import { integrationStatus, sendTestEmail, type IntegrationId } from "@/server/admin/integrations";
import { syncGithubProjects } from "@/server/github-import/sync";
import { readSetting, setSetting } from "@/server/settings";

export const testIntegration = async (id: IntegrationId) => adminAction(null, () => integrationStatus(id));

export const testEmailAction = async () =>
  adminAction(
    () => ({ action: "Sent a test email" }),
    () => sendTestEmail(),
  );

export const syncGithubAction = async () =>
  adminAction(
    () => ({ action: "Synced GitHub projects" }),
    () => syncGithubProjects(),
  );

export const setNewReposAction = async (on: boolean) =>
  adminAction(
    () => ({ action: on ? "Turned on GitHub import for new repos" : "Turned off GitHub import for new repos" }),
    async () => {
      const cur = await readSetting("githubImport");
      await setSetting("githubImport", { ...cur, newReposSince: on ? new Date().toISOString() : null });
    },
  );
