"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { ChatEvent, ChatMessage, Reaction } from "@/server/chat";

import type { PresenceEvent, TypingEvent } from "../../../worker/chat-room";

type Typist = { name: string; image: string | null; until: number };
type ServerEvent = ChatEvent | PresenceEvent | TypingEvent | { type: "pong" };

const ANON_KEY = "chat:anon";
const anonId = () => {
  try {
    let id = localStorage.getItem(ANON_KEY);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(ANON_KEY, id);
    }
    return id;
  } catch {
    return crypto.randomUUID();
  }
};

const upsert = (list: ChatMessage[], message: ChatMessage) => {
  const i = list.findIndex((m) => m.id === message.id);
  if (i === -1) return [...list, message].sort((a, b) => a.createdAt - b.createdAt);
  const next = [...list];
  // Keep the viewer-specific flags the broadcast copy doesn't carry.
  next[i] = { ...message, mine: list[i].mine ?? message.mine, myReactions: list[i].myReactions ?? message.myReactions };
  return next;
};

/**
 * Chat state: history from /api/chat/messages, live events from the ChatRoom
 * Durable Object over WebSocket (with reconnect), and polling as a fallback
 * when realtime is unavailable (e.g. `next dev`).
 */
export const useChatRoom = (initial: { messages: ChatMessage[]; total: number }) => {
  const [messages, setMessages] = useState<ChatMessage[]>(initial.messages);
  const [total, setTotal] = useState(initial.total);
  const [online, setOnline] = useState<number | null>(null);
  const [people, setPeople] = useState<PresenceEvent["people"]>([]);
  const [typing, setTyping] = useState<Record<string, Typist>>({});
  const [live, setLive] = useState(false);
  const socket = useRef<WebSocket | null>(null);
  const lastTyping = useRef(0);

  const load = useCallback(async () => {
    const res = await fetch("/api/chat/messages", { cache: "no-store" });
    if (!res.ok) return;
    const data = (await res.json()) as { messages: ChatMessage[]; total: number };
    setMessages(data.messages);
    setTotal(data.total);
  }, []);

  const apply = useCallback((event: ServerEvent) => {
    switch (event.type) {
      case "message":
        setMessages((list) => {
          if (!list.some((m) => m.id === event.message.id)) setTotal((n) => n + 1);
          return upsert(list, event.message);
        });
        setTyping((t) => Object.fromEntries(Object.entries(t).filter(([, v]) => v.name !== event.message.name)));
        break;
      case "update":
        setMessages((list) => upsert(list, event.message));
        break;
      case "delete":
        setMessages((list) => list.filter((m) => m.id !== event.id));
        setTotal((n) => Math.max(0, n - 1));
        break;
      case "reactions":
        setMessages((list) => list.map((m) => (m.id === event.id ? { ...m, reactions: event.reactions } : m)));
        break;
      case "presence":
        setOnline(event.online);
        setPeople(event.people);
        break;
      case "typing":
        setTyping((t) => ({ ...t, [event.key]: { name: event.name, image: event.image, until: Date.now() + 4000 } }));
        break;
    }
  }, []);

  // Realtime connection with exponential backoff.
  useEffect(() => {
    let stopped = false;
    let retry = 0;
    let timer: ReturnType<typeof setTimeout>;
    let ping: ReturnType<typeof setInterval>;

    const connect = async () => {
      try {
        const res = await fetch(`/api/chat/ticket?anon=${anonId()}`, { cache: "no-store" });
        if (!res.ok) throw new Error(`ticket ${res.status}`); // e.g. 429: back off and retry
        const { ticket, available } = (await res.json()) as { ticket: string; available: boolean };
        if (!available || stopped) return;
        const ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/api/chat/ws?ticket=${encodeURIComponent(ticket)}`);
        socket.current = ws;
        ws.onopen = () => {
          retry = 0;
          setLive(true);
          void load(); // catch up on anything missed while disconnected
          ping = setInterval(() => ws.readyState === WebSocket.OPEN && ws.send('{"type":"ping"}'), 25_000);
        };
        ws.onmessage = (e) => {
          try {
            apply(JSON.parse(e.data) as ServerEvent);
          } catch {}
        };
        ws.onclose = () => {
          clearInterval(ping);
          setLive(false);
          socket.current = null;
          if (!stopped) timer = setTimeout(connect, Math.min(30_000, 1000 * 2 ** retry++));
        };
      } catch {
        if (!stopped) timer = setTimeout(connect, Math.min(30_000, 1000 * 2 ** retry++));
      }
    };
    void connect();
    return () => {
      stopped = true;
      clearTimeout(timer);
      clearInterval(ping);
      socket.current?.close(1000);
    };
  }, [apply, load]);

  // Fallback polling while realtime is down.
  useEffect(() => {
    if (live) return;
    const id = setInterval(load, 12_000);
    return () => clearInterval(id);
  }, [live, load]);

  // Expire stale "is typing…" entries.
  useEffect(() => {
    if (!Object.keys(typing).length) return;
    const id = setInterval(() => {
      setTyping((t) => Object.fromEntries(Object.entries(t).filter(([, v]) => v.until > Date.now())));
    }, 1000);
    return () => clearInterval(id);
  }, [typing]);

  const send = useCallback(async (text: string, replyToId?: string | null) => {
    const res = await fetch("/api/chat/messages", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ message: text, replyToId }),
    });
    const data = (await res.json().catch(() => ({}))) as { message?: ChatMessage; error?: string };
    if (!res.ok || !data.message) return { error: data.error ?? "generic" };
    const message = data.message;
    setMessages((list) => {
      if (!list.some((m) => m.id === message.id)) setTotal((n) => n + 1);
      return upsert(list, message);
    });
    return { message };
  }, []);

  const remove = useCallback(async (id: string) => {
    const res = await fetch(`/api/chat/messages/${id}`, { method: "DELETE" });
    if (res.ok) {
      setMessages((list) => list.filter((m) => m.id !== id));
      setTotal((n) => Math.max(0, n - 1));
    }
    return res.ok;
  }, []);

  const react = useCallback(async (id: string, emoji: string) => {
    const res = await fetch(`/api/chat/messages/${id}/reactions`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ emoji }),
    });
    if (!res.ok) return;
    const data = (await res.json()) as { reactions: Reaction[]; myReactions: string[] };
    setMessages((list) => list.map((m) => (m.id === id ? { ...m, ...data } : m)));
  }, []);

  /** Tells others you're typing (throttled; the DO throttles too). */
  const notifyTyping = useCallback(() => {
    if (Date.now() - lastTyping.current < 2000) return;
    lastTyping.current = Date.now();
    if (socket.current?.readyState === WebSocket.OPEN) socket.current.send('{"type":"typing"}');
  }, []);

  return {
    messages,
    total,
    live,
    online,
    people,
    typing: Object.values(typing),
    send,
    remove,
    react,
    notifyTyping,
  };
};
