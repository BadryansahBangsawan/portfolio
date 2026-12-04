"use server";

import { revalidatePath } from "next/cache";

import {
  blockUser,
  chatUserStats,
  moderateDelete,
  replyAsAuthor,
  saveChatSettings,
  setMessageStatus,
  setPinned,
  unblockUser,
} from "@/server/admin/chat";
import { adminAction } from "@/server/admin/guard";

const refresh = () => revalidatePath("/admin/chat");

export const userStatsAction = async (email: string) => adminAction(null, () => chatUserStats(email));

export const statusAction = async (id: string, status: "visible" | "hidden" | "flagged") =>
  adminAction(
    () => ({ action: status === "visible" ? "Approved chat message" : status === "hidden" ? "Hid chat message" : "Flagged chat message", target: id }),
    async () => {
      await setMessageStatus(id, status);
      refresh();
    },
  );

export const pinAction = async (id: string, pinned: boolean) =>
  adminAction(
    () => ({ action: pinned ? "Pinned chat message" : "Unpinned chat message", target: id }),
    async () => {
      await setPinned(id, pinned);
      refresh();
    },
  );

export const deleteAction = async (id: string) =>
  adminAction(
    () => ({ action: "Deleted chat message", target: id }),
    async (user) => {
      await moderateDelete(user, id);
      refresh();
    },
  );

export const blockAction = async (email: string, hideMessages: boolean) =>
  adminAction(
    () => ({ action: "Blocked user from chat", target: email }),
    async (user) => {
      await blockUser(email, user.email, { hideMessages });
      refresh();
    },
  );

export const unblockAction = async (email: string) =>
  adminAction(
    () => ({ action: "Unblocked chat user", target: email }),
    async () => {
      await unblockUser(email);
      refresh();
    },
  );

export const replyAction = async (text: string, replyToId: string | null) =>
  adminAction(
    () => ({ action: "Replied in chat as author", target: text.slice(0, 60) }),
    async (user) => {
      await replyAsAuthor(user, text, replyToId);
      refresh();
    },
  );

export const chatSettingsAction = async (patch: { roomOpen?: boolean; wordFilter?: string[]; botEnabled?: boolean }) =>
  adminAction(
    () => ({ action: "Updated chat settings" }),
    async () => {
      await saveChatSettings(patch);
      refresh();
    },
  );
