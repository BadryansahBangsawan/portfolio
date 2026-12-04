import { DurableObject } from "cloudflare:workers";

import type { ChatEvent } from "../src/server/chat";

import { authSecret } from "../src/lib/env";

import { verifyTicket, type Ticket } from "./ticket";

type Attachment = Pick<Ticket, "k" | "n" | "i"> & { typingAt?: number };

export type PresenceEvent = {
  type: "presence";
  online: number;
  people: { name: string; image: string | null }[];
};
export type TypingEvent = { type: "typing"; key: string; name: string; image: string | null };

/** Hard cap on live sockets; each event fans out to all of them. */
const MAX_SOCKETS = 500;

/**
 * One global chat room. Uses WebSocket Hibernation so idle sockets cost
 * nothing; presence is derived from the live sockets' attachments.
 * Messages themselves live in D1 — this object only fans events out.
 */
export class ChatRoom extends DurableObject<CloudflareEnv> {
  async fetch(request: Request) {
    if (request.headers.get("Upgrade") !== "websocket") {
      return new Response("Expected WebSocket", { status: 426 });
    }
    const ticket = await verifyTicket(new URL(request.url).searchParams.get("ticket"), authSecret(this.env));
    if (!ticket) return new Response("Invalid ticket", { status: 401 });
    if (this.ctx.getWebSockets().length >= MAX_SOCKETS) return new Response("Room is full", { status: 503 });

    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ k: ticket.k, n: ticket.n, i: ticket.i } satisfies Attachment);
    // Joins are batched: one presence update per second, not one per socket.
    if ((await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(Date.now() + 1000);
    return new Response(null, { status: 101, webSocket: client });
  }

  async alarm() {
    this.sendPresence();
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    if (typeof raw !== "string" || raw.length > 512) return;
    let data: { type?: string };
    try {
      data = JSON.parse(raw);
    } catch {
      return;
    }
    const me = ws.deserializeAttachment() as Attachment;
    if (data.type === "ping") {
      ws.send(JSON.stringify({ type: "pong" }));
    } else if (data.type === "typing" && me.n) {
      // Throttle to one typing event per user every 2.5s.
      if (me.typingAt && Date.now() - me.typingAt < 2500) return;
      ws.serializeAttachment({ ...me, typingAt: Date.now() });
      this.send({ type: "typing", key: me.k, name: me.n, image: me.i } satisfies TypingEvent, ws);
    }
  }

  async webSocketClose(ws: WebSocket, code: number) {
    ws.close(code === 1005 ? 1000 : code, "bye");
    this.sendPresence(ws);
  }

  async webSocketError(ws: WebSocket) {
    this.sendPresence(ws);
  }

  /** RPC from the Next app after a write to D1. */
  async broadcast(event: ChatEvent) {
    this.send(event);
  }

  private send(event: ChatEvent | PresenceEvent | TypingEvent, except?: WebSocket) {
    const payload = JSON.stringify(event);
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === except) continue;
      try {
        ws.send(payload);
      } catch {
        // Socket already closing.
      }
    }
  }

  private sendPresence(leaving?: WebSocket) {
    const people = new Map<string, Attachment>();
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === leaving) continue;
      const a = ws.deserializeAttachment() as Attachment | null;
      if (a) people.set(a.k, a);
    }
    const named = [...people.values()].filter((p) => p.n).slice(0, 4);
    this.send({
      type: "presence",
      online: people.size,
      people: named.map((p) => ({ name: p.n!, image: p.i })),
    });
  }
}
