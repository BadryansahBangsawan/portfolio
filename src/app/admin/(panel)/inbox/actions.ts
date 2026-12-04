"use server";

import { revalidatePath } from "next/cache";

import { adminAction } from "@/server/admin/guard";
import { deleteInbox, getThread, replyToInbox, setInboxStatus } from "@/server/admin/inbox";

const refresh = () => {
  revalidatePath("/admin/inbox");
  revalidatePath("/admin", "layout");
};

export const openThread = async (id: number) =>
  adminAction(null, async () => {
    const thread = await getThread(id);
    // Mark read without revalidating: the open message stays in the list
    // until the next navigation, like a mail client.
    if (thread?.message.status === "unread") await setInboxStatus([id], "read");
    return thread;
  });

export const inboxStatusAction = async (ids: number[], status: "unread" | "read" | "archived") =>
  adminAction(
    () => ({ action: status === "archived" ? "Archived contact message" : `Marked contact message ${status}`, target: ids.join(", ") }),
    async () => {
      await setInboxStatus(ids, status);
      refresh();
    },
  );

export const inboxReplyAction = async (id: number, body: string) =>
  adminAction(
    () => ({ action: "Replied to contact message", target: String(id) }),
    async (user) => {
      const reply = await replyToInbox(id, body.trim(), user.email);
      refresh();
      return reply;
    },
  );

export const inboxDeleteAction = async (id: number) =>
  adminAction(
    () => ({ action: "Deleted contact message", target: String(id) }),
    async () => {
      await deleteInbox(id);
      refresh();
    },
  );
