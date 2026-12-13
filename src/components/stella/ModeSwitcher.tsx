import { AudioLines, MessageCircle, Mic } from "lucide-react";

import type { InteractionMode } from "@/lib/stella/modes";
import { cn } from "@/lib/utils";

const MODES = [
  { id: "chat", label: "Chat", icon: MessageCircle },
  { id: "voice", label: "Voice", icon: Mic },
  { id: "text-to-voice", label: "Text to voice", icon: AudioLines },
] as const;

type Props = {
  value: InteractionMode;
  onChange: (mode: InteractionMode) => void;
};

export function ModeSwitcher({ value, onChange }: Props) {
  return (
    <div
      className="stella-mode-switcher stella-enter-up absolute left-1/2 top-[max(0.75rem,env(safe-area-inset-top))] z-30 flex -translate-x-1/2 items-center gap-1 rounded-full border border-hairline p-1"
      role="group"
      aria-label="Stella interaction mode"
    >
      {MODES.map((mode) => {
        const Icon = mode.icon;
        const selected = value === mode.id;
        return (
          <button
            key={mode.id}
            type="button"
            aria-label={`${mode.label} mode`}
            aria-pressed={selected}
            title={mode.label}
            onClick={() => onChange(mode.id)}
            className={cn(
              "stella-mode-option flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-full border px-3 text-xs font-medium whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
              selected
                ? "border-orb/50 bg-orb/15 text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon className="size-4 shrink-0" aria-hidden />
            <span className="stella-mode-label">{mode.label}</span>
          </button>
        );
      })}
    </div>
  );
}
