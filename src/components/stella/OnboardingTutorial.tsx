import { useState } from "react";
import {
  AudioLines,
  ChevronLeft,
  ChevronRight,
  History,
  MessageCircle,
  Mic,
  Settings2,
  Sparkles,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const steps = [
  {
    icon: Sparkles,
    eyebrow: "Welcome to Stella",
    title: "A space to think out loud",
    description:
      "Start by writing in Chat. Stella replies in a private conversation that stays easy to follow.",
    tips: [
      { icon: MessageCircle, label: "Chat keeps replies written and quiet." },
      { icon: History, label: "Your conversations are saved to your account." },
    ],
  },
  {
    icon: AudioLines,
    eyebrow: "Choose your rhythm",
    title: "Talk, type, or do both",
    description:
      "Use the mode switcher at the top whenever you want a different way to connect.",
    tips: [
      { icon: Mic, label: "Voice is a hands-free spoken conversation." },
      { icon: AudioLines, label: "Text to voice lets you type and hear Stella answer." },
    ],
  },
  {
    icon: Settings2,
    eyebrow: "Make it yours",
    title: "Shape your Stella experience",
    description:
      "Open Settings to tune Stella's voice, personality, and appearance. Your preferences sync with your account.",
    tips: [
      { icon: Settings2, label: "Adjust voice, personality, and the orb." },
      { icon: History, label: "Open History to return to any conversation." },
    ],
  },
] as const;

type Props = {
  open: boolean;
  onComplete: () => void;
};

export function OnboardingTutorial({ open, onComplete }: Props) {
  const [currentStep, setCurrentStep] = useState(0);
  const step = steps[currentStep] ?? steps[0];
  const StepIcon = step.icon;
  const isLastStep = currentStep === steps.length - 1;

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onComplete();
      }}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-3xl border-hairline bg-background p-0 sm:max-w-xl">
        <div className="stella-tutorial-glow pointer-events-none absolute inset-0 overflow-hidden rounded-3xl" />
        <div className="relative p-6 sm:p-8">
          <DialogHeader className="items-start text-left">
            <div className="mb-5 grid size-12 place-items-center rounded-2xl border border-orb/20 bg-orb/10 text-orb">
              <StepIcon className="size-6" aria-hidden />
            </div>
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
              {step.eyebrow} · {currentStep + 1} of {steps.length}
            </p>
            <DialogTitle className="mt-2 text-2xl font-semibold tracking-[-0.035em] sm:text-3xl">
              {step.title}
            </DialogTitle>
            <DialogDescription className="mt-2 max-w-md text-sm leading-relaxed sm:text-base">
              {step.description}
            </DialogDescription>
          </DialogHeader>

          <div className="my-7 grid gap-3" aria-live="polite">
            {step.tips.map((tip) => {
              const TipIcon = tip.icon;
              return (
                <div
                  key={tip.label}
                  className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-2xl border border-hairline bg-secondary/30 px-4 py-3.5"
                >
                  <TipIcon className="size-4 shrink-0 text-orb" aria-hidden />
                  <p className="text-sm leading-relaxed text-foreground/90">{tip.label}</p>
                </div>
              );
            })}
          </div>

          <div className="mb-6 flex items-center gap-2" aria-label={`Tutorial step ${currentStep + 1} of ${steps.length}`}>
            {steps.map((item, index) => (
              <span
                key={item.eyebrow}
                aria-current={index === currentStep ? "step" : undefined}
                className={`h-1.5 rounded-full transition-all ${
                  index === currentStep ? "w-8 bg-orb" : "w-1.5 bg-muted-foreground/30"
                }`}
              />
            ))}
          </div>

          <DialogFooter className="flex-row items-center justify-between gap-3 sm:justify-between sm:space-x-0">
            <Button type="button" variant="ghost" onClick={onComplete}>
              Skip tutorial
            </Button>
            <div className="flex items-center gap-2">
              {currentStep > 0 ? (
                <Button
                  type="button"
                  variant="outline"
                  aria-label="Previous tutorial step"
                  onClick={() => setCurrentStep((index) => Math.max(0, index - 1))}
                >
                  <ChevronLeft className="size-4" aria-hidden />
                  Back
                </Button>
              ) : null}
              <Button
                type="button"
                aria-label={isLastStep ? "Finish tutorial" : "Next tutorial step"}
                onClick={() => {
                  if (isLastStep) onComplete();
                  else setCurrentStep((index) => Math.min(steps.length - 1, index + 1));
                }}
              >
                {isLastStep ? "Start chatting" : "Next"}
                {!isLastStep ? <ChevronRight className="size-4" aria-hidden /> : null}
              </Button>
            </div>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}