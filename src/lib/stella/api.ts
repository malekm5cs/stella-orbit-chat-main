import { generateReply } from "./reply.functions";
import type { ChatMessage, Profile } from "./settings";

/** How many recent messages are sent as context with each request. */
export const MAX_CONTEXT_MESSAGES = 20;

export type StellaRequest = { messages: ChatMessage[]; profile: Profile };

/** An error whose message is safe and friendly enough to show under the orb. */
export class StellaError extends Error {}

export function buildRequest(messages: ChatMessage[], profile: Profile): StellaRequest {
  return {
    messages: messages.slice(-MAX_CONTEXT_MESSAGES).map(({ role, content }) => ({ role, content })),
    profile,
  };
}

export function getApiUrl(): string {
  const url: unknown = import.meta.env["VITE_STELLA_API_URL"];
  return typeof url === "string" ? url.trim() : "";
}

/**
 * Sends { messages, profile } and resolves with the reply text.
 * By default this goes to Stella's built-in server function, which holds the
 * Gemini key. Setting VITE_STELLA_API_URL sends the same JSON to an external
 * endpoint (for example a Cloudflare Worker) that returns { reply } instead.
 * No API key ever lives in the browser.
 */
export async function askStella(
  messages: ChatMessage[],
  profile: Profile,
  signal?: AbortSignal,
): Promise<string> {
  const url = getApiUrl();
  if (!url) {
    let result: Awaited<ReturnType<typeof generateReply>>;
    try {
      result = await generateReply({
        data: buildRequest(messages, profile),
        ...(signal ? { signal } : {}),
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") throw error;
      throw new StellaError("I couldn't reach my AI service. Check your connection and try again.");
    }
    if (result.reply === null) throw new StellaError(result.error);
    return result.reply;
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(buildRequest(messages, profile)),
      ...(signal ? { signal } : {}),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new StellaError("I couldn't reach my AI service. Check your connection and try again.");
  }

  if (!response.ok) {
    throw new StellaError("I couldn't get a reply just now. Please try again in a moment.");
  }

  let data: unknown;
  try {
    data = await response.json();
  } catch {
    data = null;
  }
  const reply = data && typeof data === "object" ? (data as { reply?: unknown }).reply : null;
  if (typeof reply !== "string" || !reply.trim()) {
    throw new StellaError("That reply came back empty. Please try again.");
  }
  return reply.trim();
}
