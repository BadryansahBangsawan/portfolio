"use server";

import { revalidatePath } from "next/cache";

import { adminAction } from "@/server/admin/guard";
import { createToken, revokeToken, type NewTokenInput } from "@/server/mcp/tokens";
import { setSetting } from "@/server/settings";

export const createTokenAction = async (input: NewTokenInput) =>
  adminAction(
    () => ({ action: "Created MCP token", target: input.name }),
    async (user) => {
      const { token, row } = await createToken(input, user.email);
      revalidatePath("/admin/mcp");
      return { token, id: row.id };
    },
  );

export const revokeTokenAction = async (id: number) =>
  adminAction(
    () => ({ action: "Revoked MCP token", target: `#${id}` }),
    async () => {
      await revokeToken(id);
      revalidatePath("/admin/mcp");
    },
  );

export const setMcpEnabled = async (enabled: boolean) =>
  adminAction(
    () => ({ action: enabled ? "Turned on the MCP server" : "Turned off the MCP server" }),
    async () => {
      await setSetting("mcp", { enabled });
      revalidatePath("/admin/mcp");
    },
  );
