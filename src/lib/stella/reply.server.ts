import type { ChatMessage, Profile } from "./settings";

// Tried in order. A model that stalls, is overloaded or has been retired is
// skipped, so one slow model never leaves Stella silent.
const MODELS = [
  { id: "gemini-3.5-flash", timeoutMs: 10_000 },
  { id: "gemini-flash-lite-latest", timeoutMs: 10_000 },
  { id: "gemini-flash-latest", timeoutMs: 12_000 },
] as const;
const endpoint = (model: string) =>
  `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

const PERSONALITY: Record<Profile["personality"], string> = {
  Precise: "Be exact and well-reasoned. Prefer specifics over generalities.",
  Friendly: "Be warm and encouraging, while staying accurate and to the point.",
  Direct: "Be blunt and efficient. Lead with the answer and skip pleasantries.",
  Calm: "Be unhurried, steady and reassuring.",
  Playful: "Be light and witty, with a little humour, without losing accuracy.",
};

const LENGTH: Record<Profile["length"], string> = {
  Short: "Answer in one or two short sentences.",
  Balanced: "Answer in two to four sentences.",
  Detailed: "Answer thoroughly, in up to two short paragraphs.",
};

const MAX_TOKENS: Record<Profile["length"], number> = {
  Short: 1024,
  Balanced: 2048,
  Detailed: 4096,
};

/** Stella's base personality plus the user's profile, as one system prompt. */
export function buildSystemPrompt(profile: Profile): string {
  const lines = [
    "You are Stella, a voice and chat assistant that appears as a glowing orb.",
    "You are intelligent, precise, concise and proactive, and you politely challenge wrong assumptions instead of going along with them.",
    "Your replies are shown as a few lines of text and read aloud, so write plain spoken sentences: no markdown, no lists, no headings, no emoji, no code blocks unless explicitly asked.",
    PERSONALITY[profile.personality],
    LENGTH[profile.length],
    `Always reply in ${profile.language}.`,
    profile.proactive
      ? "When it genuinely helps, suggest a next step or ask one clarifying question."
      : "Do not suggest next steps or ask follow-up questions unless you cannot answer without one.",
  ];
  if (profile.name) {
    lines.push(
      `The user's name is ${profile.name}. Address them by name now and then, not in every reply.`,
    );
  }
  if (profile.customInstructions) {
    lines.push(`The user's own instructions for you: ${profile.customInstructions}`);
  }
  return lines.join("\n");
}

export type ReplyResult = { reply: string } | { reply: null; error: string };

export async function generateStellaReply(
  messages: ChatMessage[],
  profile: Profile,
  apiKey: string | undefined,
): Promise<ReplyResult> {
  if (!apiKey) {
    return { reply: null, error: "Stella isn't connected to her AI service yet." };
  }

  // Gemini expects the conversation to open with the user.
  const firstUser = messages.findIndex((m) => m.role === "user");
  const contents = (firstUser === -1 ? [] : messages.slice(firstUser)).map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }],
  }));
  if (contents.length === 0) {
    return { reply: null, error: "I didn't catch a message. Please try again." };
  }

  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: buildSystemPrompt(profile) }] },
    contents,
    generationConfig: { temperature: 0.7, maxOutputTokens: MAX_TOKENS[profile.length] },
  });

  let busy = false;
  for (const model of MODELS) {
    let response: Response;
    try {
      response = await fetch(endpoint(model.id), {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body,
        signal: AbortSignal.timeout(model.timeoutMs),
      });
    } catch (error) {
      console.error(`Stella: ${model.id} did not answer`, error);
      continue;
    }

    if (!response.ok) {
      console.error(
        `Stella: ${model.id} returned`,
        response.status,
        (await response.text()).slice(0, 300),
      );
      if (response.status === 429) busy = true;
      // A rejected key or request will not improve with another model.
      if (response.status === 400 || response.status === 401 || response.status === 403) break;
      continue;
    }

    const data = (await response.json().catch(() => null)) as {
      candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[];
    } | null;
    const reply = (data?.candidates?.[0]?.content?.parts ?? [])
      .filter((p) => !p.thought && typeof p.text === "string")
      .map((p) => p.text)
      .join("")
      .trim();
    if (reply) return { reply };
    console.error(`Stella: ${model.id} returned an empty reply`);
  }

  return {
    reply: null,
    error: busy
      ? "I'm getting a lot of requests right now. Please try again in a moment."
      : "I couldn't get a reply just now. Please try again in a moment.",
  };
}
