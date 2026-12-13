import type { InteractionMode } from "./modes";

export type Personality = "Precise" | "Friendly" | "Direct" | "Calm" | "Playful";
export type ResponseLength = "Short" | "Balanced" | "Detailed";
export type MicMode = "toggle" | "push";

export type Settings = {
  interactionMode: InteractionMode;
  orbColor: string;
  colorReactsToState: boolean;
  orbSize: number; // 0 small, 1 medium, 2 large
  intensity: number; // 0 calm, 1 normal, 2 energetic
  starfield: boolean;
  vignette: boolean;
  name: string;
  personality: Personality;
  length: ResponseLength;
  customInstructions: string;
  language: string; // BCP-47 code
  proactive: boolean;
  voiceEnabled: boolean;
  /** Hands-free conversation: listen again after each spoken exchange. */
  voiceMode: boolean;
  voiceURI: string; // "" = best available
  rate: number;
  pitch: number;
  micMode: MicMode;
  silenceMs: number;
  rememberConversation: boolean;
  tutorialCompleted: boolean;
};

export type Profile = {
  name: string;
  personality: Personality;
  length: ResponseLength;
  language: string;
  customInstructions: string;
  proactive: boolean;
};

export type ChatMessage = { role: "user" | "assistant"; content: string };

export const COLOR_PRESETS = [
  { name: "Silver", value: "#e9edf3" },
  { name: "Ice Blue", value: "#8fd3ff" },
  { name: "Violet", value: "#a78bfa" },
  { name: "Emerald", value: "#34d399" },
  { name: "Amber", value: "#fbbf24" },
  { name: "Crimson", value: "#e5334b" },
  { name: "Rose", value: "#fb7185" },
] as const;

export const STATE_TINTS = {
  idle: null,
  listening: "#7fd4ff",
  thinking: "#b79cff",
  speaking: "#ffd9a0",
} as const;

export const PERSONALITIES: Personality[] = ["Precise", "Friendly", "Direct", "Calm", "Playful"];
export const LENGTHS: ResponseLength[] = ["Short", "Balanced", "Detailed"];

export const LANGUAGES = [
  { code: "en-US", name: "English" },
  { code: "es-ES", name: "Spanish" },
  { code: "fr-FR", name: "French" },
  { code: "de-DE", name: "German" },
  { code: "it-IT", name: "Italian" },
  { code: "pt-PT", name: "Portuguese" },
  { code: "nl-NL", name: "Dutch" },
  { code: "el-GR", name: "Greek" },
  { code: "pl-PL", name: "Polish" },
  { code: "sv-SE", name: "Swedish" },
  { code: "tr-TR", name: "Turkish" },
  { code: "ar-SA", name: "Arabic" },
  { code: "hi-IN", name: "Hindi" },
  { code: "ja-JP", name: "Japanese" },
  { code: "ko-KR", name: "Korean" },
  { code: "zh-CN", name: "Chinese" },
] as const;

export const SIZE_LABELS = ["Small", "Medium", "Large"] as const;
export const INTENSITY_LABELS = ["Calm", "Normal", "Energetic"] as const;
export const SIZE_SCALE = [0.8, 1, 1.2] as const;
export const INTENSITY_SCALE = [0.5, 1, 1.7] as const;

export const DEFAULT_SETTINGS: Settings = {
  interactionMode: "chat",
  orbColor: COLOR_PRESETS[0].value,
  colorReactsToState: false,
  orbSize: 1,
  intensity: 1,
  starfield: false,
  vignette: false,
  name: "",
  personality: "Precise",
  length: "Balanced",
  customInstructions: "",
  language: "en-US",
  proactive: true,
  voiceEnabled: true,
  voiceMode: true,
  voiceURI: "",
  rate: 1,
  pitch: 1,
  micMode: "toggle",
  silenceMs: 1500,
  rememberConversation: true,
  tutorialCompleted: false,
};

const SETTINGS_KEY = "stella.settings.v1";
const CONVERSATION_KEY = "stella.conversation.v1";

export function languageName(code: string): string {
  return LANGUAGES.find((l) => l.code === code)?.name ?? "English";
}

/** The profile object sent with every request. Language is sent as its English name. */
export function toProfile(s: Settings): Profile {
  return {
    name: s.name.trim(),
    personality: s.personality,
    length: s.length,
    language: languageName(s.language),
    customInstructions: s.customInstructions.trim(),
    proactive: s.proactive,
  };
}

export function mergeSettings(raw: unknown): Settings {
  const out: Record<string, unknown> = { ...DEFAULT_SETTINGS };
  if (raw && typeof raw === "object") {
    const src = raw as Record<string, unknown>;
    for (const key of Object.keys(DEFAULT_SETTINGS)) {
      const value = src[key];
      if (typeof value === typeof out[key]) out[key] = value;
    }
  }
  return out as Settings;
}

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    return mergeSettings(raw ? JSON.parse(raw) : null);
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(s: Settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    /* storage unavailable */
  }
}

export function loadConversation(): ChatMessage[] {
  try {
    const raw = localStorage.getItem(CONVERSATION_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (m): m is ChatMessage =>
        !!m &&
        typeof m === "object" &&
        ((m as ChatMessage).role === "user" || (m as ChatMessage).role === "assistant") &&
        typeof (m as ChatMessage).content === "string",
    );
  } catch {
    return [];
  }
}

export function saveConversation(messages: ChatMessage[] | null) {
  try {
    if (messages === null) localStorage.removeItem(CONVERSATION_KEY);
    else localStorage.setItem(CONVERSATION_KEY, JSON.stringify(messages));
  } catch {
    /* storage unavailable */
  }
}
