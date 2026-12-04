import "server-only";

import { getCloudflareContext } from "@opennextjs/cloudflare";

export type AiMessage = { role: "system" | "user" | "assistant"; content: string };

type Options = { model?: string; temperature?: number; maxTokens?: number };

const DEFAULT_BASE_URL = "https://9router.badry.engineer/v1";
const DEFAULT_MODEL = "AI-PORTOFOLIO";

/**
 * OpenAI-compatible gateway from the environment: OmniRoute once it has a
 * key, otherwise xAI with the key the previous deployment already set.
 */
export const aiGateway = () => {
  const { env } = getCloudflareContext();
  if (!env.OMNIROUTE_API_KEY && env.XAI_API_KEY && env.XAI_MODEL) {
    return { name: "xAI", baseUrl: "https://api.x.ai/v1", apiKey: env.XAI_API_KEY, model: env.XAI_MODEL };
  }
  return {
    name: "OmniRoute",
    baseUrl: (env.OMNIROUTE_BASE_URL || DEFAULT_BASE_URL).replace(/\/$/, ""),
    apiKey: env.OMNIROUTE_API_KEY,
    model: env.OMNIROUTE_MODEL || DEFAULT_MODEL,
  };
};

const request = (messages: AiMessage[], options: Options, stream: boolean) => {
  const g = aiGateway();
  return fetch(`${g.baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(g.apiKey ? { Authorization: `Bearer ${g.apiKey}` } : {}),
    },
    body: JSON.stringify({
      model: options.model || g.model,
      messages,
      temperature: options.temperature ?? 0.4,
      max_tokens: options.maxTokens ?? 600,
      stream,
    }),
    signal: AbortSignal.timeout(45_000),
  });
};

/** Whole answer at once (chat @cs bot, admin playground). */
export const completeChat = async (messages: AiMessage[], options: Options = {}) => {
  const res = await request(messages, options, false);
  if (!res.ok) throw new Error(`AI gateway ${res.status}`);
  const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const text = json.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error("AI gateway returned no content");
  return text;
};

/**
 * Streams the answer as plain text deltas (OpenAI SSE → text). `onDone`
 * receives the full text once the stream finishes (used for logging).
 */
export const streamChat = async (
  messages: AiMessage[],
  options: Options,
  onDone?: (full: string) => void | Promise<void>,
) => {
  const res = await request(messages, options, true);
  if (!res.ok || !res.body) throw new Error(`AI gateway ${res.status}`);

  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let buffer = "";
  let full = "";

  return res.body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        buffer += decoder.decode(chunk, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          const data = line.replace(/^data:\s*/, "").trim();
          if (!data || data === "[DONE]" || !line.startsWith("data:")) continue;
          try {
            const delta = (JSON.parse(data) as { choices?: { delta?: { content?: string } }[] }).choices?.[0]?.delta?.content;
            if (delta) {
              full += delta;
              controller.enqueue(encoder.encode(delta));
            }
          } catch {
            // Ignore keep-alive or partial lines.
          }
        }
      },
      async flush() {
        await onDone?.(full);
      },
    }),
  );
};
