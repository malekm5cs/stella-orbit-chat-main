import { ArrowUp, History, Mic, Settings as SettingsIcon } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react";

import stellaLogo from "@/assets/stella-logo.png.asset.json";
import orbImage from "@/assets/stella-orb.jpg.asset.json";
import { askStella, StellaError } from "@/lib/stella/api";
import {
  appendMessage,
  clearThreadMessages,
  createThread,
  deleteThread,
  saveAccountPreferences,
} from "@/lib/stella/history.functions";
import { ACCOUNT_QUERY_KEY, THREADS_QUERY_KEY } from "@/lib/stella/history.queries";
import type { AccountProfile, ThreadData, ThreadSummary } from "@/lib/stella/history.types";
import { shouldSpeakReplies, type InteractionMode } from "@/lib/stella/modes";
import {
  DEFAULT_SETTINGS,
  INTENSITY_SCALE,
  SIZE_SCALE,
  STATE_TINTS,
  loadSettings,
  mergeSettings,
  saveConversation,
  saveSettings,
  toProfile,
  type ChatMessage,
  type Settings,
} from "@/lib/stella/settings";
import {
  chunkReply,
  createRecognition,
  pickVoice,
  synthSupported,
  type Recognition,
} from "@/lib/stella/speech";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";

import { Conversation } from "./Conversation";
import { HistoryPanel } from "./HistoryPanel";
import { ModeSwitcher } from "./ModeSwitcher";
import { OnboardingTutorial } from "./OnboardingTutorial";
import { Orb, type OrbState } from "./Orb";
import { SettingsPanel } from "./SettingsPanel";

type Display = {
  id: number;
  kind: "reply" | "notice";
  text: string;
  /** Delay between words, in ms. */
  wordMs: number;
};

type ListenSession = {
  rec: Recognition;
  finalText: string;
  interim: string;
  error: string | null;
  cancelled: boolean;
  /** Send automatically once the user stops talking. */
  silence: boolean;
  timer: number | null;
};

type Analyser = {
  stream: MediaStream;
  ctx: AudioContext;
  node: AnalyserNode;
  data: Uint8Array<ArrayBuffer>;
};

const wait = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

function isEditable(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
}

function useVoices() {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  useEffect(() => {
    if (!synthSupported()) return;
    const read = () => setVoices(window.speechSynthesis.getVoices());
    read();
    window.speechSynthesis.addEventListener("voiceschanged", read);
    return () => window.speechSynthesis.removeEventListener("voiceschanged", read);
  }, []);
  return voices;
}

function Starfield() {
  const shadow = useMemo(() => {
    // Seeded so the sky is the same on every visit.
    let seed = 20240612;
    const next = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    return Array.from({ length: 110 }, () => {
      const x = (next() * 100).toFixed(2);
      const y = (next() * 100).toFixed(2);
      const size = next() > 0.85 ? 1 : 0;
      const alpha = Math.round(12 + next() * 38);
      return `${x}vw ${y}vh 0 ${size}px color-mix(in oklab, var(--foreground) ${alpha}%, transparent)`;
    }).join(", ");
  }, []);
  return (
    <div
      aria-hidden
      className="stella-twinkle pointer-events-none absolute left-0 top-0 size-px rounded-full"
      style={{ boxShadow: shadow }}
    />
  );
}

type StellaProps = {
  thread: ThreadData;
  threads: ThreadSummary[];
  account: AccountProfile;
};

export function Stella({ thread, threads, account }: StellaProps) {
  const [settings, setSettings] = useState<Settings>(() => {
    const local = loadSettings();
    const hasSyncedPreferences =
      !!account.preferences &&
      typeof account.preferences === "object" &&
      Object.keys(account.preferences).length > 0;
    const merged = hasSyncedPreferences ? mergeSettings(account.preferences) : local;
    return { ...merged, name: merged.name || account.displayName };
  });
  const [tutorialOpen, setTutorialOpen] = useState(() => !settings.tutorialCompleted);
  const [messages, setMessages] = useState<ChatMessage[]>(thread.messages);
  const [orbState, setOrbStateRaw] = useState<OrbState>("idle");
  const [display, setDisplay] = useState<Display | null>(null);
  const [visible, setVisible] = useState(false);
  const [input, setInput] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const appendMessageFn = useServerFn(appendMessage);
  const createThreadFn = useServerFn(createThread);
  const deleteThreadFn = useServerFn(deleteThread);
  const clearThreadMessagesFn = useServerFn(clearThreadMessages);
  const saveAccountPreferencesFn = useServerFn(saveAccountPreferences);
  const voices = useVoices();
  const mode = settings.interactionMode;

  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const messagesRef = useRef(messages);
  messagesRef.current = messages;
  const voicesRef = useRef(voices);
  voicesRef.current = voices;
  const orbStateRef = useRef<OrbState>("idle");
  const settingsOpenRef = useRef(false);
  settingsOpenRef.current = settingsOpen;
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const runRef = useRef(0); // bumps whenever the current reply is superseded
  const abortRef = useRef<AbortController | null>(null);
  const displayId = useRef(0);
  const fadeTimer = useRef<number | null>(null);
  const sessionRef = useRef<ListenSession | null>(null);
  const analyserRef = useRef<Analyser | null>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const suppressClickUntil = useRef(0);
  // True while a hands-free conversation is running.
  const voiceLoopRef = useRef(false);
  const startListeningRef = useRef<(auto?: boolean) => void>(() => undefined);

  const setOrb = useCallback((s: OrbState) => {
    orbStateRef.current = s;
    setOrbStateRaw(s);
  }, []);

  // ------------------------------------------------------------ persistence
  useEffect(() => saveSettings(settings), [settings]);
  useEffect(() => {
    saveConversation(settings.rememberConversation ? messages : null);
  }, [messages, settings.rememberConversation]);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void saveAccountPreferencesFn({
        data: { displayName: settings.name, preferences: settings },
      })
        .then(() => {
          queryClient.setQueryData<AccountProfile>(ACCOUNT_QUERY_KEY, (current) =>
            current ? { ...current, displayName: settings.name, preferences: settings } : current,
          );
        })
        .catch(() =>
          toast.error("Your preferences couldn't sync. They are still saved on this device."),
        );
    }, 700);
    return () => window.clearTimeout(timer);
  }, [queryClient, saveAccountPreferencesFn, settings]);

  const update = useCallback((patch: Partial<Settings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const completeTutorial = useCallback(() => {
    setTutorialOpen(false);
    update({ tutorialCompleted: true });
  }, [update]);

  // ------------------------------------------------------------ live captions
  const clearFadeTimer = () => {
    if (fadeTimer.current !== null) window.clearTimeout(fadeTimer.current);
    fadeTimer.current = null;
  };

  const showText = useCallback((kind: Display["kind"], text: string, wordMs = 55) => {
    clearFadeTimer();
    displayId.current += 1;
    setDisplay({ id: displayId.current, kind, text, wordMs });
    setVisible(true);
  }, []);

  const fadeText = useCallback((afterMs: number) => {
    clearFadeTimer();
    fadeTimer.current = window.setTimeout(() => setVisible(false), afterMs);
  }, []);

  // ------------------------------------------------------------ speaking
  const stopSpeech = useCallback(() => {
    utteranceRef.current = null;
    if (synthSupported()) window.speechSynthesis.cancel();
  }, []);

  const speak = useCallback((text: string) => {
    return new Promise<void>((resolve) => {
      if (!synthSupported()) return resolve();
      const s = settingsRef.current;
      const u = new SpeechSynthesisUtterance(text);
      const voice = pickVoice(voicesRef.current, s.language, s.voiceURI);
      if (voice) u.voice = voice;
      u.lang = voice?.lang ?? s.language;
      u.rate = s.rate;
      u.pitch = s.pitch;
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        window.clearTimeout(guard);
        resolve();
      };
      // Some browsers never fire "end"; don't let the orb speak forever.
      const guard = window.setTimeout(finish, 4000 + (text.length * 130) / s.rate);
      u.onend = finish;
      u.onerror = finish;
      utteranceRef.current = u; // keep a reference so it isn't collected mid-speech
      window.speechSynthesis.speak(u);
    });
  }, []);

  const presentReply = useCallback(
    async (reply: string, run: number) => {
      const presentationMode = modeRef.current;
      if (presentationMode === "chat") {
        setOrb("idle");
        return;
      }
      const narrow = window.innerWidth < 640;
      const chunks = chunkReply(reply, narrow ? 150 : 230);
      const s = settingsRef.current;
      const voiced = shouldSpeakReplies(presentationMode, s.voiceEnabled, synthSupported());
      setOrb(voiced ? "speaking" : "idle");
      for (const chunk of chunks) {
        if (runRef.current !== run) return;
        const words = chunk.split(" ").length;
        showText("reply", chunk, voiced ? Math.round(300 / s.rate) : 60);
        if (voiced) await speak(chunk);
        else await wait(1400 + words * 320);
      }
      if (runRef.current !== run) return;
      setOrb("idle");
      fadeText(4500);
      // A hands-free exchange began by voice, so listen for the next thing.
      if (voiceLoopRef.current) startListeningRef.current(true);
    },
    [fadeText, setOrb, showText, speak],
  );

  /** Stops whatever Stella is saying, hearing or working on. */
  const interrupt = useCallback(() => {
    runRef.current += 1;
    voiceLoopRef.current = false;
    abortRef.current?.abort();
    abortRef.current = null;
    stopSpeech();
    const session = sessionRef.current;
    if (session) {
      session.cancelled = true;
      if (session.timer !== null) window.clearTimeout(session.timer);
      try {
        session.rec.abort();
      } catch {
        /* already stopped */
      }
    }
    if (orbStateRef.current !== "listening") setOrb("idle");
    fadeText(0);
  }, [fadeText, setOrb, stopSpeech]);

  const changeMode = useCallback(
    (next: InteractionMode) => {
      if (modeRef.current === next) return;
      interrupt();
      setOrb("idle");
      setDisplay(null);
      setVisible(false);
      update({ interactionMode: next });
    },
    [interrupt, setOrb, update],
  );

  // ------------------------------------------------------------ microphone level
  const stopAnalyser = useCallback(() => {
    const a = analyserRef.current;
    analyserRef.current = null;
    if (!a) return;
    a.stream.getTracks().forEach((t) => t.stop());
    void a.ctx.close().catch(() => undefined);
  }, []);

  const startAnalyser = useCallback(async (session: ListenSession) => {
    // Phones can't share the microphone between speech recognition and an
    // analyser, so there the orb uses a gentle stand-in level instead.
    if (window.matchMedia("(pointer: coarse)").matches) return;
    if (!navigator.mediaDevices?.getUserMedia) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (sessionRef.current !== session) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const ctx = new AudioContext();
      const node = ctx.createAnalyser();
      node.fftSize = 512;
      ctx.createMediaStreamSource(stream).connect(node);
      analyserRef.current = { stream, ctx, node, data: new Uint8Array(node.fftSize) };
    } catch {
      /* no analyser: the orb falls back to its own motion */
    }
  }, []);

  const getLevel = useCallback(() => {
    const a = analyserRef.current;
    if (!a) return null;
    a.node.getByteTimeDomainData(a.data);
    let sum = 0;
    for (const v of a.data) {
      const d = (v - 128) / 128;
      sum += d * d;
    }
    return Math.min(1, Math.sqrt(sum / a.data.length) * 5);
  }, []);

  // ------------------------------------------------------------ sending
  const send = useCallback(
    async (raw: string, fromVoice = false) => {
      const text = raw.trim();
      if (!text) return;
      const sentMode = modeRef.current;
      if (sentMode === "chat" && fromVoice) return;
      voiceLoopRef.current = sentMode !== "chat" && fromVoice && settingsRef.current.voiceMode;

      // A new interaction replaces anything in progress.
      runRef.current += 1;
      const run = runRef.current;
      abortRef.current?.abort();
      stopSpeech();
      const session = sessionRef.current;
      if (session) {
        session.cancelled = true;
        if (session.timer !== null) window.clearTimeout(session.timer);
        try {
          session.rec.abort();
        } catch {
          /* already stopped */
        }
      }

      // Speaking has to be unlocked from a tap or key press on some phones.
      if (shouldSpeakReplies(sentMode, settingsRef.current.voiceEnabled, synthSupported())) {
        const primer = new SpeechSynthesisUtterance("");
        primer.volume = 0;
        window.speechSynthesis.speak(primer);
      }

      const history = [...messagesRef.current, { role: "user" as const, content: text }];
      messagesRef.current = history;
      setMessages(history);
      setOrb("thinking");
      fadeText(0);

      const controller = new AbortController();
      abortRef.current = controller;
      try {
        try {
          await appendMessageFn({ data: { threadId: thread.id, role: "user", content: text } });
          void queryClient.invalidateQueries({ queryKey: THREADS_QUERY_KEY });
        } catch {
          throw new StellaError(
            "Your message couldn't be saved. Check your connection and try again.",
          );
        }

        const reply = await askStella(history, toProfile(settingsRef.current), controller.signal);
        if (runRef.current !== run) return;
        const next = [...messagesRef.current, { role: "assistant" as const, content: reply }];
        messagesRef.current = next;
        setMessages(next);
        try {
          await appendMessageFn({
            data: { threadId: thread.id, role: "assistant", content: reply },
          });
          void queryClient.invalidateQueries({ queryKey: THREADS_QUERY_KEY });
          void queryClient.invalidateQueries({ queryKey: ["stella", "thread", thread.id] });
        } catch {
          toast.error("Stella's reply is visible, but it couldn't be saved to your account.");
        }
        if (sentMode === "chat") {
          setOrb("idle");
          return;
        }
        await presentReply(reply, run);
      } catch (error) {
        if (runRef.current !== run) return;
        voiceLoopRef.current = false;
        setOrb("idle");
        showText(
          "notice",
          error instanceof StellaError ? error.message : "Something went wrong. Please try again.",
        );
        fadeText(7000);
      }
    },
    [appendMessageFn, fadeText, presentReply, queryClient, setOrb, showText, stopSpeech, thread.id],
  );

  // ------------------------------------------------------------ listening
  const finishListening = useCallback((sendIt: boolean) => {
    const session = sessionRef.current;
    if (!session) return;
    session.cancelled = !sendIt;
    if (session.timer !== null) window.clearTimeout(session.timer);
    session.timer = null;
    try {
      if (sendIt) session.rec.stop();
      else session.rec.abort();
    } catch {
      /* already stopped */
    }
  }, []);

  /**
   * `auto` is true when hands-free mode starts listening again by itself;
   * `handsFree` when the voice button started it (always sends on silence).
   */
  const startListening = useCallback(
    (auto = false, handsFree = false) => {
      if (modeRef.current === "chat" || sessionRef.current) return;
      if (!auto) interrupt();

      const rec = createRecognition();
      if (!rec) {
        if (auto) return;
        showText(
          "notice",
          "Voice input isn't supported in this browser. Switch to Chat to type instead.",
        );
        fadeText(7000);
        return;
      }

      const s = settingsRef.current;
      rec.lang = s.language;
      rec.continuous = true;
      rec.interimResults = true;
      const session: ListenSession = {
        rec,
        finalText: "",
        interim: "",
        error: null,
        cancelled: false,
        silence: auto || handsFree || s.micMode === "toggle",
        timer: null,
      };

      rec.onresult = (e) => {
        let fin = "";
        let interim = "";
        for (let i = 0; i < e.results.length; i++) {
          const r = e.results[i];
          if (!r) continue;
          if (r.isFinal) fin += r[0].transcript;
          else interim += r[0].transcript;
        }
        session.finalText = fin;
        session.interim = interim;
        // Automatic silence detection: send once the user has stopped talking.
        if (session.silence) {
          if (session.timer !== null) window.clearTimeout(session.timer);
          session.timer = window.setTimeout(
            () => finishListening(true),
            settingsRef.current.silenceMs,
          );
        }
      };
      rec.onerror = (e) => {
        session.error = e.error;
      };
      rec.onend = () => {
        if (session.timer !== null) window.clearTimeout(session.timer);
        if (sessionRef.current === session) {
          sessionRef.current = null;
          stopAnalyser();
        }
        if (session.cancelled) {
          if (orbStateRef.current === "listening") setOrb("idle");
          return;
        }
        const heard = `${session.finalText} ${session.interim}`.trim();
        if (session.error === "not-allowed" || session.error === "service-not-allowed") {
          setOrb("idle");
          showText("notice", "Microphone access is off. Switch to Chat to type instead.");
          fadeText(7000);
        } else if (heard) {
          void send(heard, session.silence);
        } else {
          setOrb("idle");
          if (session.error && !["no-speech", "aborted"].includes(session.error)) {
            showText("notice", "I couldn't hear that. Please try again.");
            fadeText(6000);
          }
        }
      };

      try {
        rec.start();
      } catch {
        if (auto) return;
        showText(
          "notice",
          "The microphone isn't available right now. Switch to Chat to type instead.",
        );
        fadeText(7000);
        return;
      }
      sessionRef.current = session;
      setOrb("listening");
      void startAnalyser(session);
    },
    [fadeText, finishListening, interrupt, send, setOrb, showText, startAnalyser, stopAnalyser],
  );

  startListeningRef.current = startListening;

  // ------------------------------------------------------------ orb input
  const busy = () => orbStateRef.current === "speaking" || orbStateRef.current === "thinking";

  const onOrbClick = () => {
    if (modeRef.current === "chat") {
      inputRef.current?.focus();
      return;
    }
    if (settingsRef.current.micMode === "push") return;
    if (performance.now() < suppressClickUntil.current) return;
    if (busy()) {
      // In a hands-free conversation, cutting Stella off means "my turn".
      const takeOver = voiceLoopRef.current && orbStateRef.current === "speaking";
      interrupt();
      if (takeOver) startListening();
    } else if (sessionRef.current) finishListening(true);
    else startListening();
  };

  /** Starts or ends a hands-free conversation. */
  const onVoiceButton = () => {
    if (modeRef.current === "chat") return;
    if (sessionRef.current) finishListening(true);
    else if (busy()) interrupt();
    else startListening(false, true);
  };

  const pressStart = () => {
    if (modeRef.current === "chat" || settingsRef.current.micMode !== "push") return;
    if (busy()) interrupt();
    else startListening();
  };
  const pressEnd = () => {
    if (modeRef.current === "chat" || settingsRef.current.micMode !== "push") return;
    finishListening(true);
  };

  // Space interrupts Stella while she is speaking.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.repeat) return;
      if (orbStateRef.current !== "speaking") return;
      if (settingsOpenRef.current || isEditable(e.target)) return;
      e.preventDefault();
      suppressClickUntil.current = performance.now() + 600;
      interrupt();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [interrupt]);

  // Stop everything when the page goes away.
  useEffect(() => {
    return () => {
      runRef.current += 1;
      abortRef.current?.abort();
      if (synthSupported()) window.speechSynthesis.cancel();
      const session = sessionRef.current;
      if (session) {
        session.cancelled = true;
        try {
          session.rec.abort();
        } catch {
          /* already stopped */
        }
      }
      stopAnalyser();
      clearFadeTimer();
    };
  }, [stopAnalyser]);

  // ------------------------------------------------------------ settings actions
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const text = input;
    setInput("");
    void send(text);
  };

  const testVoice = () => {
    stopSpeech();
    const name = settingsRef.current.name.trim();
    void speak(name ? `Hello ${name}. I'm Stella.` : "Hello. I'm Stella.");
  };

  const clearConversation = async () => {
    interrupt();
    try {
      await clearThreadMessagesFn({ data: { threadId: thread.id } });
      messagesRef.current = [];
      setMessages([]);
      await queryClient.invalidateQueries({ queryKey: ["stella", "thread", thread.id] });
      toast.success("Conversation cleared");
    } catch {
      toast.error("This conversation couldn't be cleared. Please try again.");
    }
  };

  const exportConversation = () => {
    const name = settingsRef.current.name.trim() || "You";
    const body = messagesRef.current
      .map((m) => `${m.role === "user" ? name : "Stella"}: ${m.content}`)
      .join("\n\n");
    const url = URL.createObjectURL(new Blob([body], { type: "text/plain;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `stella-conversation-${new Date().toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const newConversation = async () => {
    try {
      const created = await createThreadFn({ data: {} });
      await queryClient.invalidateQueries({ queryKey: THREADS_QUERY_KEY });
      setHistoryOpen(false);
      await navigate({ to: "/chat/$threadId", params: { threadId: created.id } });
    } catch {
      toast.error("A new conversation couldn't be created. Please try again.");
    }
  };

  const removeConversation = async (threadId: string) => {
    try {
      await deleteThreadFn({ data: { threadId } });
      await queryClient.invalidateQueries({ queryKey: THREADS_QUERY_KEY });
      queryClient.removeQueries({ queryKey: ["stella", "thread", threadId] });
      toast.success("Conversation deleted");
      if (threadId === thread.id) await navigate({ to: "/chat" });
    } catch {
      toast.error("This conversation couldn't be deleted. Please try again.");
    }
  };

  const signOut = async () => {
    interrupt();
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/auth", search: { redirect: "/chat" }, replace: true });
  };

  // ------------------------------------------------------------ render
  const tint = settings.colorReactsToState ? STATE_TINTS[orbState] : null;
  const orbColor = tint
    ? `color-mix(in oklab, ${settings.orbColor} 62%, ${tint})`
    : settings.orbColor;
  const rootStyle = {
    "--orb-c": orbColor,
    "--orb-mult": SIZE_SCALE[settings.orbSize] ?? 1,
  } as CSSProperties;

  const orbLabel =
    mode === "chat"
      ? "Focus the written message input"
      : orbState === "listening"
        ? "Stop listening"
        : orbState === "speaking"
          ? "Interrupt Stella"
          : orbState === "thinking"
            ? "Stella is thinking. Tap to cancel"
            : settings.micMode === "push"
              ? "Hold to talk to Stella"
              : "Talk to Stella";

  const voiceActionLabel =
    orbState === "listening"
      ? "Stop listening"
      : orbState === "thinking"
        ? "Cancel reply"
        : orbState === "speaking"
          ? "Interrupt Stella"
          : "Talk to Stella";

  return (
    <div
      className="stella-root fixed inset-0 overflow-hidden bg-background text-foreground"
      style={rootStyle}
      data-mode={mode}
    >
      {settings.starfield ? <Starfield /> : null}
      {settings.vignette ? (
        <div aria-hidden className="stella-vignette pointer-events-none absolute inset-0" />
      ) : null}

      <img
        src={stellaLogo.url}
        alt="Stella"
        width={32}
        height={32}
        draggable={false}
        className="stella-logo-breathe stella-brand pointer-events-none absolute left-[max(1rem,env(safe-area-inset-left))] top-[max(1rem,env(safe-area-inset-top))] z-30 size-8 select-none"
      />

      <button
        type="button"
        aria-label="Open chat history"
        onClick={() => setHistoryOpen(true)}
        className="stella-enter-up absolute left-[max(3.75rem,env(safe-area-inset-left))] top-[max(1rem,env(safe-area-inset-top))] z-30 flex h-9 cursor-pointer items-center gap-2 rounded-full border border-hairline bg-background/60 px-3 text-xs font-medium text-muted-foreground backdrop-blur-md transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
      >
        <History className="size-4" aria-hidden />
        <span className="stella-history-label">History</span>
      </button>

      <ModeSwitcher value={mode} onChange={changeMode} />

      <main
        className={cn(
          "stella-stage absolute inset-0",
          settingsOpen && "scale-90 opacity-60 md:-translate-x-[14%]",
        )}
        data-mode={mode}
      >
        <h1 className="sr-only">Stella</h1>
        <Conversation
          active={mode === "chat"}
          messages={messages}
          thinking={mode === "chat" && orbState === "thinking"}
          notice={mode === "chat" && visible && display?.kind === "notice" ? display.text : null}
          input={input}
          inputRef={inputRef}
          onInputChange={setInput}
          onSend={(text) => void send(text)}
          onInterrupt={interrupt}
        />

        <div className="stella-orb-zone">
          <div className="stella-presence relative flex flex-col items-center">
            <Orb
              state={orbState}
              intensity={INTENSITY_SCALE[settings.intensity] ?? 1}
              getLevel={getLevel}
              imageUrl={orbImage.url}
              aria-label={orbLabel}
              onClick={onOrbClick}
              onPointerDown={pressStart}
              onPointerUp={pressEnd}
              onPointerLeave={pressEnd}
              onPointerCancel={pressEnd}
              onContextMenu={(e) => e.preventDefault()}
              onKeyDown={(e) => {
                if ((e.key === " " || e.key === "Enter") && !e.repeat) pressStart();
              }}
              onKeyUp={(e) => {
                if (e.key === " " || e.key === "Enter") pressEnd();
              }}
            />
            {mode !== "chat" ? (
              <div
                className={cn(
                  "stella-live-display absolute w-[min(88vw,560px)] text-center transition-opacity duration-700",
                  visible ? "opacity-100" : "opacity-0",
                )}
                data-mode={mode}
                onTransitionEnd={() => {
                  if (!visible) setDisplay(null);
                }}
              >
                <p className="sr-only" role="status" aria-live="polite">
                  {display?.text ?? ""}
                </p>
                {display ? (
                  <p
                    key={display.id}
                    aria-hidden
                    className={cn(
                      "text-balance",
                      display.kind === "reply"
                        ? "text-lg leading-relaxed text-foreground/90 sm:text-xl"
                        : "text-sm leading-relaxed text-muted-foreground",
                    )}
                  >
                    {display.text.split(" ").map((word, i) => (
                      <span key={i}>
                        <span
                          className="stella-word"
                          style={{ animationDelay: `${i * display.wordMs}ms` }}
                        >
                          {word}
                        </span>{" "}
                      </span>
                    ))}
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </main>

      {mode === "text-to-voice" ? (
        <div className="stella-enter-up absolute inset-x-0 bottom-0 z-20 flex items-center justify-center gap-2 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2">
          <form
            onSubmit={onSubmit}
            className="stella-bar flex h-12 w-full max-w-[640px] items-center gap-2 rounded-full border border-hairline bg-background/60 pl-5 pr-1.5 backdrop-blur-md focus-within:border-orb/60"
          >
            <label htmlFor="stella-message" className="sr-only">
              Message Stella
            </label>
            <input
              id="stella-message"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Message Stella"
              autoComplete="off"
              enterKeyHint="send"
              className="min-w-0 flex-1 bg-transparent text-base text-foreground caret-orb outline-hidden placeholder:text-muted-foreground"
            />
            <button
              type="button"
              onClick={onVoiceButton}
              aria-pressed={orbState === "listening"}
              aria-label={orbState === "listening" ? "End voice input" : "Start voice input"}
              title="Talk with Stella hands-free"
              className={cn(
                "stella-press flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                orbState === "listening"
                  ? "stella-pulse border-orb bg-orb text-background"
                  : "border-hairline text-foreground hover:border-orb/60",
              )}
            >
              <Mic className="size-4" aria-hidden />
              <span>{orbState === "listening" ? "Listening" : "Voice"}</span>
            </button>
            <button
              type="submit"
              aria-label="Send message"
              disabled={!input.trim()}
              className="stella-press grid size-9 shrink-0 cursor-pointer place-items-center rounded-full bg-orb text-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:scale-75 disabled:cursor-default disabled:opacity-25"
            >
              <ArrowUp className="size-4" aria-hidden />
            </button>
          </form>
        </div>
      ) : null}

      {mode === "voice" ? (
        <div className="stella-enter-up absolute inset-x-0 bottom-0 z-20 flex flex-col items-center gap-2 px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={onVoiceButton}
            aria-pressed={orbState === "listening"}
            className={cn(
              "stella-press flex h-12 cursor-pointer items-center gap-2 rounded-full border px-5 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
              orbState === "listening"
                ? "stella-pulse border-orb bg-orb text-background"
                : "border-hairline bg-background/60 text-foreground backdrop-blur-md hover:border-orb/60",
            )}
          >
            <Mic className="size-4" aria-hidden />
            {voiceActionLabel}
          </button>
          <p className="text-center text-xs text-muted-foreground" aria-live="polite">
            {orbState === "listening"
              ? "Speak naturally. Stella answers when you pause."
              : orbState === "thinking"
                ? "Stella is thinking…"
                : orbState === "speaking"
                  ? "Her words appear here as she speaks."
                  : "Tap Stella or the button, then start talking."}
          </p>
        </div>
      ) : null}

      <button
        type="button"
        aria-label="Open settings"
        onClick={() => setSettingsOpen(true)}
        data-open={settingsOpen}
        className="stella-gear stella-enter-up absolute right-[max(1rem,env(safe-area-inset-right))] top-[max(1rem,env(safe-area-inset-top))] z-30 grid size-9 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
      >
        <SettingsIcon className="size-[18px]" aria-hidden />
      </button>

      <HistoryPanel
        open={historyOpen}
        onOpenChange={setHistoryOpen}
        threads={threads}
        activeThreadId={thread.id}
        account={account}
        onNewChat={() => void newConversation()}
        onDeleteThread={(threadId) => void removeConversation(threadId)}
        onSignOut={() => void signOut()}
      />

      <SettingsPanel
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        settings={settings}
        update={update}
        voices={voices}
        voiceSupported={synthSupported()}
        hasConversation={messages.length > 0}
        onTestVoice={testVoice}
        onClearConversation={() => void clearConversation()}
        onExportConversation={exportConversation}
        onResetSettings={() => {
          interrupt();
          setOrb("idle");
          setSettings({
            ...DEFAULT_SETTINGS,
            tutorialCompleted: settingsRef.current.tutorialCompleted,
          });
        }}
      />
      <OnboardingTutorial open={tutorialOpen} onComplete={completeTutorial} />
    </div>
  );
}
