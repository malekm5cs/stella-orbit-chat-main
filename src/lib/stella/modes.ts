export type InteractionMode = "chat" | "voice" | "text-to-voice";

/** Chat is intentionally silent, regardless of the saved speech preference. */
export function shouldSpeakReplies(
  mode: InteractionMode,
  voiceEnabled: boolean,
  speechSupported: boolean,
): boolean {
  return mode !== "chat" && voiceEnabled && speechSupported;
}

/** Voice is a spoken conversation; the other modes keep the message composer. */
export function allowsTyping(mode: InteractionMode): boolean {
  return mode !== "voice";
}
