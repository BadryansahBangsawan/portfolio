import { DurableObject } from "cloudflare:workers";

import type { NowCoding } from "../src/server/integrations/github-activity";

export type StatusEvent = { type: "coding"; data: NowCoding };

/** Hard cap on live sockets; every visitor's tab holds one. */
const MAX_SOCKETS = 2000;

/**
 * Site-wide, read-only status feed for the top-bar island. Visitors only
 * listen (incoming messages are ignored); the Next app pushes events through
 * `broadcast` when a GitHub webhook arrives. Hibernation keeps idle sockets free.
 */
export class StatusHub extends DurableObject<CloudflareEnv> {
  constructor(ctx: DurableObjectState, env: CloudflareEnv) {
    super(ctx, env);
    // Answer keep-alive pings without waking the object from hibernation.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
  }

  async fetch(request: Request) {
    if (request.headers.get("Upgrade") !== "websocket") {
      return new Response("Expected WebSocket", { status: 426 });
    }
    if (this.ctx.getWebSockets().length >= MAX_SOCKETS) return new Response("Busy", { status: 503 });
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage() {
    // Listen-only: pings are auto-answered and anything else is ignored.
  }

  async webSocketClose(ws: WebSocket, code: number) {
    ws.close(code === 1005 ? 1000 : code, "bye");
  }

  /** RPC from the Next app. */
  async broadcast(event: StatusEvent) {
    const payload = JSON.stringify(event);
    for (const ws of this.ctx.getWebSockets()) {
      try {
        ws.send(payload);
      } catch {
        // Socket already closing.
      }
    }
  }
}
