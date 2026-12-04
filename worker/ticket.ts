/**
 * Short-lived HMAC-signed identity for the chat WebSocket. Issued by
 * /api/chat/ticket (Next) and verified inside the ChatRoom Durable Object, so
 * the socket never needs cookies or a database lookup.
 */
export type Ticket = {
  /** Stable presence key: user id, or a random id for signed-out viewers. */
  k: string;
  /** Display name (null for anonymous viewers). */
  n: string | null;
  i: string | null;
  exp: number;
};

const encoder = new TextEncoder();
const b64url = (bytes: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromB64url = (value: string) =>
  Uint8Array.from(atob(value.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

const key = (secret: string) =>
  crypto.subtle.importKey("raw", encoder.encode(`chat-ticket:${secret}`), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);

export const signTicket = async (ticket: Omit<Ticket, "exp">, secret: string, ttlSeconds = 120) => {
  const payload = b64url(encoder.encode(JSON.stringify({ ...ticket, exp: Date.now() + ttlSeconds * 1000 })));
  const sig = await crypto.subtle.sign("HMAC", await key(secret), encoder.encode(payload));
  return `${payload}.${b64url(sig)}`;
};

export const verifyTicket = async (token: string | null, secret: string): Promise<Ticket | null> => {
  if (!token) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const ok = await crypto.subtle.verify("HMAC", await key(secret), fromB64url(sig), encoder.encode(payload));
  if (!ok) return null;
  const ticket = JSON.parse(new TextDecoder().decode(fromB64url(payload))) as Ticket;
  return ticket.exp > Date.now() ? ticket : null;
};
