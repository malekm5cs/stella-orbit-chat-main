import { describe, expect, it } from "vitest";

import { buildRequest } from "@/lib/stella/api";
import { allowsTyping, shouldSpeakReplies } from "@/lib/stella/modes";
import { chunkReply } from "@/lib/stella/speech";
import { DEFAULT_SETTINGS, toProfile, type ChatMessage } from "@/lib/stella/settings";

describe("Stella request", () => {
  it("sends only the last 20 messages as context", () => {
    const messages: ChatMessage[] = Array.from({ length: 27 }, (_, i) => ({
      role: i % 2 === 0 ? "user" : "assistant",
      content: `m${i}`,
    }));

    const body = buildRequest(messages, toProfile(DEFAULT_SETTINGS));

    expect(body.messages).toHaveLength(20);
    expect(body.messages[0]?.content).toBe("m7");
    expect(body.messages[19]?.content).toBe("m26");
  });

  it("sends the profile with exactly the agreed fields", () => {
    const profile = toProfile({ ...DEFAULT_SETTINGS, name: " Ada ", language: "fr-FR" });

    expect(Object.keys(profile).sort()).toEqual(
      ["customInstructions", "language", "length", "name", "personality", "proactive"].sort(),
    );
    expect(profile.name).toBe("Ada");
    expect(profile.personality).toBe("Precise");
    expect(profile.language).toBe("French");
  });
});

describe("interaction modes", () => {
  it("opens in Chat by default", () => {
    expect(DEFAULT_SETTINGS.interactionMode).toBe("chat");
  });

  it("keeps Chat written only even when spoken replies are enabled", () => {
    expect(shouldSpeakReplies("chat", true, true)).toBe(false);
  });

  it("speaks replies in Text to voice when speech is enabled", () => {
    expect(shouldSpeakReplies("text-to-voice", true, true)).toBe(true);
  });

  it("speaks replies in Voice when speech is enabled", () => {
    expect(shouldSpeakReplies("voice", true, true)).toBe(true);
  });

  it("removes typing only from the spoken Voice conversation", () => {
    expect(allowsTyping("voice")).toBe(false);
    expect(allowsTyping("chat")).toBe(true);
    expect(allowsTyping("text-to-voice")).toBe(true);
  });
});

describe("reply passages", () => {
  it("keeps every word and never exceeds the passage size", () => {
    const text =
      "First sentence here. Second one is a little longer than the first! And a third? " +
      "Averyveryverylongsentencewithoutanybreaks that keeps going on and on and on for a while.";
    const chunks = chunkReply(text, 60);

    expect(chunks.join(" ")).toBe(text);
    for (const c of chunks) expect(c.length).toBeLessThanOrEqual(60);
  });
});

describe("Stella's instructions to the model", () => {
  it("applies the base personality and the user's profile", async () => {
    const { buildSystemPrompt } = await import("@/lib/stella/reply.server");
    const prompt = buildSystemPrompt(
      toProfile({
        ...DEFAULT_SETTINGS,
        name: "Ada",
        language: "fr-FR",
        length: "Short",
        customInstructions: "I am a pilot.",
      }),
    );

    expect(prompt).toContain("politely challenge wrong assumptions");
    expect(prompt).toContain("Ada");
    expect(prompt).toContain("Always reply in French.");
    expect(prompt).toContain("one or two short sentences");
    expect(prompt).toContain("I am a pilot.");
  });
});
