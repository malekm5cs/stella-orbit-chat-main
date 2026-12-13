import { useId, type CSSProperties, type ReactNode } from "react";
import { AudioLines, Database, Info, Palette, SlidersHorizontal, UserRound } from "lucide-react";

import blacLogo from "@/assets/blac-logo-white.png.asset.json";
import stellaLogo from "@/assets/stella-logo.png.asset.json";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import {
  COLOR_PRESETS,
  INTENSITY_LABELS,
  LANGUAGES,
  LENGTHS,
  PERSONALITIES,
  SIZE_LABELS,
  type Settings,
} from "@/lib/stella/settings";
import { voicesForLanguage } from "@/lib/stella/speech";
import { cn } from "@/lib/utils";

export const APP_VERSION = "1.0.0";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  settings: Settings;
  update: (patch: Partial<Settings>) => void;
  voices: SpeechSynthesisVoice[];
  voiceSupported: boolean;
  hasConversation: boolean;
  onTestVoice: () => void;
  onClearConversation: () => void;
  onExportConversation: () => void;
  onResetSettings: () => void;
};

const fieldClass =
  "stella-field w-full rounded-xl border border-input bg-secondary/20 px-3.5 py-2.5 text-base text-foreground placeholder:text-muted-foreground sm:text-sm";

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: (id: string) => ReactNode;
}) {
  const id = useId();
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-sm text-foreground">
        {label}
      </label>
      {children(id)}
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

function Toggle({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-hairline/60 bg-secondary/15 p-3.5">
      <div className="min-w-0">
        <label htmlFor={id} className="block text-sm text-foreground">
          {label}
        </label>
        {hint ? <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p> : null}
      </div>
      <Switch
        id={id}
        checked={checked}
        onCheckedChange={onChange}
        className="stella-switch shrink-0 [&>span]:bg-foreground data-[state=checked]:[&>span]:bg-background"
      />
    </div>
  );
}

function Range({
  label,
  value,
  min,
  max,
  step,
  display,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (v: number) => void;
}) {
  const id = useId();
  return (
    <div className="space-y-2 rounded-xl border border-hairline/60 bg-secondary/15 p-3.5">
      <div className="flex items-baseline justify-between gap-4">
        <label htmlFor={id} className="text-sm text-foreground">
          {label}
        </label>
        <span className="text-xs text-muted-foreground">{display}</span>
      </div>
      <input
        id={id}
        type="range"
        className="stella-range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={display}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}

function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="space-y-2">
      <p className="text-sm text-foreground">{label}</p>
      <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={o.value === value}
            onClick={() => onChange(o.value)}
            className={cn(
              "stella-field stella-chip cursor-pointer rounded-full border px-3 py-1.5 text-sm",
              o.value === value
                ? "border-orb/50 bg-orb/15 text-foreground"
                : "border-input text-muted-foreground hover:bg-accent hover:text-foreground",
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function SettingsPanel({
  open,
  onOpenChange,
  settings: s,
  update,
  voices,
  voiceSupported,
  hasConversation,
  onTestVoice,
  onClearConversation,
  onExportConversation,
  onResetSettings,
}: Props) {
  const languageVoices = voicesForLanguage(voices, s.language);
  const isPreset = COLOR_PRESETS.some((c) => c.value === s.orbColor);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        style={{ "--orb-c": s.orbColor } as CSSProperties}
        className="stella-panel w-full gap-0 overflow-y-auto overflow-x-hidden border-l border-hairline bg-background p-0 sm:max-w-[460px]"
      >
        <SheetHeader className="stella-settings-header stella-rise border-b border-hairline px-6 pb-6 pt-6 text-left">
          <div className="flex items-center gap-3 pr-10">
            <span className="stella-settings-icon grid size-10 shrink-0 place-items-center rounded-xl">
              <SlidersHorizontal className="size-4" aria-hidden />
            </span>
            <div>
              <p className="text-[10px] font-medium uppercase tracking-[0.2em] text-muted-foreground">
                Your Stella
              </p>
              <SheetTitle className="mt-0.5 text-2xl font-semibold tracking-[-0.035em]">
                Settings
              </SheetTitle>
            </div>
          </div>
          <SheetDescription className="mt-3 text-sm leading-relaxed text-muted-foreground">
            Fine-tune her presence, personality, and voice. Changes sync to your account.
          </SheetDescription>
        </SheetHeader>

        <Accordion
          type="single"
          collapsible
          defaultValue="appearance"
          className="space-y-3 px-5 pb-10 pt-5"
        >
          <AccordionItem
            value="appearance"
            className="stella-settings-section stella-rise"
            style={{ "--i": 1 } as CSSProperties}
          >
            <AccordionTrigger className="stella-trigger px-4 py-4 hover:no-underline">
              <span className="flex items-center gap-3">
                <Palette className="size-4 text-muted-foreground" aria-hidden />
                <span>Appearance</span>
              </span>
            </AccordionTrigger>
            <AccordionContent className="stella-stagger space-y-6 px-4 pb-5 pt-2">
              <div className="space-y-3">
                <p className="text-sm text-foreground">Orb color</p>
                <div
                  role="radiogroup"
                  aria-label="Orb color"
                  className="flex flex-wrap items-center gap-3"
                >
                  {COLOR_PRESETS.map((c) => (
                    <button
                      key={c.value}
                      type="button"
                      role="radio"
                      aria-checked={s.orbColor === c.value}
                      aria-label={c.name}
                      title={c.name}
                      onClick={() => update({ orbColor: c.value })}
                      style={{ backgroundColor: c.value, "--sw": c.value } as CSSProperties}
                      className={cn(
                        "stella-field stella-swatch size-8 cursor-pointer rounded-full border border-hairline",
                        s.orbColor === c.value &&
                          "ring-2 ring-foreground ring-offset-2 ring-offset-background",
                      )}
                    />
                  ))}
                </div>
                <Field label="Custom color">
                  {(id) => (
                    <div className="flex items-center gap-3">
                      <input
                        id={id}
                        type="color"
                        value={s.orbColor}
                        onChange={(e) => update({ orbColor: e.target.value })}
                        className={cn(
                          "stella-field h-9 w-14 cursor-pointer rounded-md border border-input bg-background p-1",
                          !isPreset &&
                            "ring-2 ring-foreground ring-offset-2 ring-offset-background",
                        )}
                      />
                      <span className="text-xs uppercase text-muted-foreground">{s.orbColor}</span>
                    </div>
                  )}
                </Field>
              </div>
              <Toggle
                label="Color reacts to state"
                hint="A different tint while idle, listening, thinking and speaking."
                checked={s.colorReactsToState}
                onChange={(v) => update({ colorReactsToState: v })}
              />
              <Range
                label="Orb size"
                min={0}
                max={2}
                step={1}
                value={s.orbSize}
                display={SIZE_LABELS[s.orbSize] ?? "Medium"}
                onChange={(v) => update({ orbSize: v })}
              />
              <Range
                label="Animation intensity"
                min={0}
                max={2}
                step={1}
                value={s.intensity}
                display={INTENSITY_LABELS[s.intensity] ?? "Normal"}
                onChange={(v) => update({ intensity: v })}
              />
              <div className="space-y-4">
                <p className="text-sm text-foreground">Background</p>
                <Toggle
                  label="Subtle starfield"
                  checked={s.starfield}
                  onChange={(v) => update({ starfield: v })}
                />
                <Toggle
                  label="Soft vignette"
                  checked={s.vignette}
                  onChange={(v) => update({ vignette: v })}
                />
              </div>
            </AccordionContent>
          </AccordionItem>

          <AccordionItem
            value="personalisation"
            className="stella-settings-section stella-rise"
            style={{ "--i": 2 } as CSSProperties}
          >
            <AccordionTrigger className="stella-trigger px-4 py-4 hover:no-underline">
              <span className="flex items-center gap-3">
                <UserRound className="size-4 text-muted-foreground" aria-hidden />
                <span>Personalisation</span>
              </span>
            </AccordionTrigger>
            <AccordionContent className="stella-stagger space-y-6 px-4 pb-5 pt-2">
              <Field label="Your name" hint="Stella addresses you by it.">
                {(id) => (
                  <input
                    id={id}
                    type="text"
                    autoComplete="given-name"
                    maxLength={60}
                    value={s.name}
                    onChange={(e) => update({ name: e.target.value })}
                    className={fieldClass}
                  />
                )}
              </Field>
              <Segmented
                label="Stella's personality"
                value={s.personality}
                options={PERSONALITIES.map((p) => ({ value: p, label: p }))}
                onChange={(v) => update({ personality: v })}
              />
              <Segmented
                label="Response length"
                value={s.length}
                options={LENGTHS.map((l) => ({ value: l, label: l }))}
                onChange={(v) => update({ length: v })}
              />
              <Field label="Custom instructions">
                {(id) => (
                  <textarea
                    id={id}
                    rows={4}
                    maxLength={2000}
                    value={s.customInstructions}
                    placeholder="How should Stella respond? Anything she should know about you?"
                    onChange={(e) => update({ customInstructions: e.target.value })}
                    className={cn(fieldClass, "resize-y")}
                  />
                )}
              </Field>
              <Field label="Language" hint="Used for listening, speaking and replies.">
                {(id) => (
                  <select
                    id={id}
                    value={s.language}
                    onChange={(e) => update({ language: e.target.value, voiceURI: "" })}
                    className={fieldClass}
                  >
                    {LANGUAGES.map((l) => (
                      <option key={l.code} value={l.code}>
                        {l.name}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
              <Toggle
                label="Proactive mode"
                hint="Stella may suggest next steps and ask a clarifying question when it helps."
                checked={s.proactive}
                onChange={(v) => update({ proactive: v })}
              />
            </AccordionContent>
          </AccordionItem>

          <AccordionItem
            value="voice"
            className="stella-settings-section stella-rise"
            style={{ "--i": 3 } as CSSProperties}
          >
            <AccordionTrigger className="stella-trigger px-4 py-4 hover:no-underline">
              <span className="flex items-center gap-3">
                <AudioLines className="size-4 text-muted-foreground" aria-hidden />
                <span>Voice and audio</span>
              </span>
            </AccordionTrigger>
            <AccordionContent className="stella-stagger space-y-6 px-4 pb-5 pt-2">
              <Toggle
                label="Hands-free voice conversations"
                hint="In Voice mode, Stella listens again after each reply. Stay quiet or tap the orb to end."
                checked={s.voiceMode}
                onChange={(v) => update({ voiceMode: v })}
              />
              <Toggle
                label="Spoken replies"
                hint={
                  voiceSupported
                    ? "Used in Voice and Text to voice. Chat always stays written."
                    : "This browser can't speak replies aloud."
                }
                checked={s.voiceEnabled}
                onChange={(v) => update({ voiceEnabled: v })}
              />
              <Field label="Voice picker">
                {(id) => (
                  <select
                    id={id}
                    value={languageVoices.some((v) => v.voiceURI === s.voiceURI) ? s.voiceURI : ""}
                    onChange={(e) => update({ voiceURI: e.target.value })}
                    className={fieldClass}
                  >
                    <option value="">Best available</option>
                    {languageVoices.map((v) => (
                      <option key={v.voiceURI} value={v.voiceURI}>
                        {v.name} ({v.lang})
                      </option>
                    ))}
                  </select>
                )}
              </Field>
              <Range
                label="Speech speed"
                min={0.6}
                max={1.6}
                step={0.05}
                value={s.rate}
                display={`${s.rate.toFixed(2)}x`}
                onChange={(v) => update({ rate: v })}
              />
              <Range
                label="Pitch"
                min={0.5}
                max={1.5}
                step={0.05}
                value={s.pitch}
                display={s.pitch.toFixed(2)}
                onChange={(v) => update({ pitch: v })}
              />
              <Segmented
                label="Microphone mode"
                value={s.micMode}
                options={[
                  { value: "toggle", label: "Tap to toggle" },
                  { value: "push", label: "Push to talk" },
                ]}
                onChange={(v) => update({ micMode: v })}
              />
              <Range
                label="Silence timeout"
                min={800}
                max={3000}
                step={100}
                value={s.silenceMs}
                display={`${(s.silenceMs / 1000).toFixed(1)} s`}
                onChange={(v) => update({ silenceMs: v })}
              />
              <Button
                variant="outline"
                className="stella-btn"
                onClick={onTestVoice}
                disabled={!voiceSupported}
              >
                Test voice
              </Button>
            </AccordionContent>
          </AccordionItem>

          <AccordionItem
            value="data"
            className="stella-settings-section stella-rise"
            style={{ "--i": 4 } as CSSProperties}
          >
            <AccordionTrigger className="stella-trigger px-4 py-4 hover:no-underline">
              <span className="flex items-center gap-3">
                <Database className="size-4 text-muted-foreground" aria-hidden />
                <span>Conversation and data</span>
              </span>
            </AccordionTrigger>
            <AccordionContent className="stella-stagger space-y-6 px-4 pb-5 pt-2">
              <Toggle
                label="Keep a local backup"
                hint="Threads sync to your account; also keep a backup on this device."
                checked={s.rememberConversation}
                onChange={(v) => update({ rememberConversation: v })}
              />
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  className="stella-btn"
                  onClick={onClearConversation}
                  disabled={!hasConversation}
                >
                  Clear conversation
                </Button>
                <Button
                  variant="outline"
                  className="stella-btn"
                  onClick={onExportConversation}
                  disabled={!hasConversation}
                >
                  Export as .txt
                </Button>
              </div>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="outline" className="stella-btn">
                    Reset all settings
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Reset all settings?</AlertDialogTitle>
                    <AlertDialogDescription>
                      Appearance, personalisation and voice settings return to their defaults. Your
                      conversation is kept.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={onResetSettings}>Reset</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </AccordionContent>
          </AccordionItem>

          <AccordionItem
            value="about"
            className="stella-settings-section stella-rise"
            style={{ "--i": 5 } as CSSProperties}
          >
            <AccordionTrigger className="stella-trigger px-4 py-4 hover:no-underline">
              <span className="flex items-center gap-3">
                <Info className="size-4 text-muted-foreground" aria-hidden />
                <span>Info and about</span>
              </span>
            </AccordionTrigger>
            <AccordionContent className="stella-stagger space-y-6 pt-1 text-sm">
              <div className="flex items-center gap-4">
                <img
                  src={stellaLogo.url}
                  alt="Stella logo"
                  width={48}
                  height={48}
                  className="stella-logo-breathe size-12"
                  loading="lazy"
                />
                <div>
                  <p className="text-2xl font-semibold leading-none tracking-[-0.03em] text-foreground">
                    Stella
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">Version {APP_VERSION}</p>
                </div>
              </div>
              <p className="text-foreground">
                Stella is a voice and chat assistant, an orb you can talk to.
              </p>
              <div className="space-y-2">
                <p className="text-foreground">How to use</p>
                <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
                  <li>Chat: type and read animated replies beside Stella.</li>
                  <li>Voice: talk with Stella while her captions appear in front of her.</li>
                  <li>Text to voice: type to Stella and hear her answer.</li>
                  <li>Tap the orb or press Space to interrupt.</li>
                  <li>Open settings with the gear icon.</li>
                </ul>
              </div>
              <div className="space-y-3 border-t border-hairline pt-5">
                <div className="flex items-center gap-3">
                  <img
                    src={blacLogo.url}
                    alt="BLAC logo"
                    width={15}
                    height={24}
                    className="h-6 w-auto"
                    loading="lazy"
                  />
                  <p className="text-foreground">Stella is a product of BLAC</p>
                </div>
                <p className="text-muted-foreground">
                  <a
                    href="https://blacdev.com"
                    target="_blank"
                    rel="noreferrer"
                    className="stella-field rounded-sm text-foreground underline underline-offset-4"
                  >
                    blacdev.com
                  </a>
                  <span className="px-2">·</span>
                  <a
                    href="mailto:hello.blac.dev@gmail.com"
                    className="stella-field rounded-sm text-foreground underline underline-offset-4"
                  >
                    hello.blac.dev@gmail.com
                  </a>
                </p>
              </div>
              <p className="text-muted-foreground">
                Your settings and conversation stay on your device. Messages are sent to Stella's AI
                service only to generate replies.
              </p>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </SheetContent>
    </Sheet>
  );
}
