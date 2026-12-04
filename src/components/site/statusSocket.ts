"use client";

import type { StatusEvent } from "../../../worker/status-hub";

type Listener = { onEvent: (event: StatusEvent) => void; onOpen?: () => void };

const listeners = new Set<Listener>();
let socket: WebSocket | null = null;
let retry = 0;
let timer: ReturnType<typeof setTimeout> | undefined;
let ping: ReturnType<typeof setInterval> | undefined;

const connect = () => {
  const ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/api/status/ws`);
  socket = ws;
  ws.onopen = () => {
    retry = 0;
    // Catch up on anything pushed while disconnected.
    for (const l of listeners) l.onOpen?.();
    ping = setInterval(() => ws.readyState === WebSocket.OPEN && ws.send("ping"), 30_000);
  };
  ws.onmessage = (e) => {
    if (typeof e.data !== "string" || e.data === "pong") return;
    try {
      const event = JSON.parse(e.data) as StatusEvent;
      for (const l of listeners) l.onEvent(event);
    } catch {}
  };
  ws.onclose = () => {
    clearInterval(ping);
    if (socket === ws) socket = null;
    if (listeners.size) timer = setTimeout(connect, Math.min(30_000, 1000 * 2 ** retry++));
  };
};

/**
 * Live status events from the StatusHub Durable Object. One socket per tab,
 * shared by every subscriber (the desktop and phone islands both mount).
 */
export const subscribeStatus = (listener: Listener) => {
  listeners.add(listener);
  if (listeners.size === 1 && !socket) connect();
  return () => {
    listeners.delete(listener);
    if (listeners.size) return;
    clearTimeout(timer);
    clearInterval(ping);
    socket?.close(1000);
    socket = null;
  };
};
