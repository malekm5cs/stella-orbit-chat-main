export type RecognitionResult = { isFinal: boolean; 0: { transcript: string } };
export type RecognitionEvent = { results: ArrayLike<RecognitionResult> };
export type RecognitionErrorEvent = { error: string };
export type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: RecognitionEvent) => void) | null;
  onerror: ((e: RecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

export function createRecognition(): Recognition | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as Record<string, unknown>;
  const Ctor = (w["SpeechRecognition"] ?? w["webkitSpeechRecognition"]) as
    (new () => Recognition) | undefined;
  if (!Ctor) return null;
  try {
    return new Ctor();
  } catch {
    return null;
  }
}

export function synthSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

const norm = (lang: string) => lang.replace("_", "-").toLowerCase();

export function voicesForLanguage(
  voices: SpeechSynthesisVoice[],
  lang: string,
): SpeechSynthesisVoice[] {
  const prefix = norm(lang).split("-")[0] ?? "";
  return voices.filter((v) => norm(v.lang).split("-")[0] === prefix);
}

function voiceScore(v: SpeechSynthesisVoice, lang: string): number {
  let score = 0;
  if (norm(v.lang) === norm(lang)) score += 2;
  if (/natural|neural|premium|enhanced/i.test(v.name)) score += 4;
  if (/google|siri/i.test(v.name)) score += 2;
  if (/samantha|karen|daniel|moira|aria|jenny/i.test(v.name)) score += 1;
  if (v.default) score += 0.5;
  return score;
}

/** The chosen voice if it still exists, otherwise the best available one for the language. */
export function pickVoice(
  voices: SpeechSynthesisVoice[],
  lang: string,
  voiceURI: string,
): SpeechSynthesisVoice | null {
  if (voiceURI) {
    const chosen = voices.find((v) => v.voiceURI === voiceURI);
    if (chosen) return chosen;
  }
  const candidates = voicesForLanguage(voices, lang);
  let best: SpeechSynthesisVoice | null = null;
  let bestScore = -1;
  for (const v of candidates) {
    const s = voiceScore(v, lang);
    if (s > bestScore) {
      best = v;
      bestScore = s;
    }
  }
  return best;
}

/** Splits a reply into short passages (about 1-4 lines each) at sentence boundaries. */
export function chunkReply(text: string, maxChars: number): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  const sentences = clean.match(/[^.!?。！？]+[.!?。！？]*["')\]]*\s*/g) ?? [clean];
  const pieces: string[] = [];
  for (const sentence of sentences) {
    const s = sentence.trim();
    if (!s) continue;
    if (s.length <= maxChars) {
      pieces.push(s);
      continue;
    }
    let line = "";
    for (const word of s.split(" ")) {
      if (line && line.length + word.length + 1 > maxChars) {
        pieces.push(line);
        line = word;
      } else {
        line = line ? `${line} ${word}` : word;
      }
    }
    if (line) pieces.push(line);
  }
  const chunks: string[] = [];
  let current = "";
  for (const piece of pieces) {
    if (current && current.length + piece.length + 1 > maxChars) {
      chunks.push(current);
      current = piece;
    } else {
      current = current ? `${current} ${piece}` : piece;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}
