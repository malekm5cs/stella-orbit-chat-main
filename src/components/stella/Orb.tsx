import { useEffect, useId, useRef, type ButtonHTMLAttributes } from "react";

export type OrbState = "idle" | "listening" | "thinking" | "speaking";

const STATES: OrbState[] = ["idle", "listening", "thinking", "speaking"];

type Props = {
  state: OrbState;
  /** Animation strength multiplier: calm < 1 < energetic. */
  intensity: number;
  /** Live audio level 0..1, or null when none is available. */
  getLevel: () => number | null;
  imageUrl: string;
} & ButtonHTMLAttributes<HTMLButtonElement>;

/**
 * The orb. One animation loop blends the four states by weight, so every
 * change of state is a smooth cross-fade rather than a cut.
 */
export function Orb({ state, intensity, getLevel, imageUrl, ...buttonProps }: Props) {
  const ref = useRef<HTMLButtonElement>(null);
  const offsetRef = useRef<SVGFEOffsetElement>(null);
  const warpRef = useRef<SVGFEDisplacementMapElement>(null);
  const filterId = `orb-warp-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const live = useRef({ state, intensity, getLevel });
  live.current = { state, intensity, getLevel };

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const weights: Record<OrbState, number> = { idle: 1, listening: 0, thinking: 0, speaking: 0 };
    let amp = 0;
    let rot = 0;
    let last = performance.now();
    let frame = 0;
    let warpAt = 0;
    let born = 0;

    // The living surface: a slow noise field drifts in a circle under the
    // artwork and bends it, so the orb keeps moving even when idle.
    const setWarp = (now: number, strength: number, speed: number) => {
      if (now < warpAt) return;
      warpAt = now + 32;
      const offset = offsetRef.current;
      const warp = warpRef.current;
      if (!offset || !warp) return;
      const a = (now / 1000) * speed;
      offset.setAttribute("dx", (Math.cos(a) * 38 + Math.sin(a * 0.37) * 12).toFixed(2));
      offset.setAttribute("dy", (Math.sin(a) * 38 + Math.cos(a * 0.53) * 12).toFixed(2));
      warp.setAttribute("scale", (el.clientWidth * strength).toFixed(2));
    };

    const set = (name: string, value: number, unit = "") =>
      el.style.setProperty(name, `${value.toFixed(4)}${unit}`);

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = now / 1000;
      if (!born) born = now;
      // Entrance: she spins up out of the dark on first paint.
      const p = Math.min(1, (now - born) / 1800);
      const intro = 1 - (1 - p) ** 3;
      const { state: current, intensity: I, getLevel: level } = live.current;

      const blend = 1 - Math.exp(-dt * 3.5);
      for (const s of STATES) {
        weights[s] += ((s === current ? 1 : 0) - weights[s]) * blend;
      }
      const { idle: wi, listening: wl, thinking: wt, speaking: ws } = weights;

      // Keep speech motion soft: speech synthesis has no reliable audio meter,
      // so use a slow, even pulse rather than random jumps between frames.
      let target = 0;
      const real = current === "listening" || current === "speaking" ? level() : null;
      if (real !== null) {
        target = current === "speaking" ? Math.min(0.5, real * 0.45) : real;
      } else if (current === "speaking") {
        target = 0.26 + 0.12 * Math.sin(t * 1.35) + 0.04 * Math.sin(t * 2.7 + 0.8);
      } else if (current === "listening") {
        target = 0.14 + 0.08 * Math.sin(t * 2.3);
      }
      const risingRate = current === "speaking" ? 4.5 : 18;
      const fallingRate = current === "speaking" ? 2.8 : 7;
      amp += (target - amp) * (1 - Math.exp(-dt * (target > amp ? risingRate : fallingRate)));

      if (motionQuery.matches) {
        // Reduced motion: no movement, only a gentle fade.
        set("--o-opacity", 0.86 + 0.14 * Math.sin(t * 0.9));
        set("--o-sx", 1);
        set("--o-sy", 1);
        set("--o-rot", 0, "deg");
        set("--o-skew", 0, "deg");
        set("--o-bright", 1 + 0.12 * (wl + ws) - 0.06 * wt);
        set("--o-glow", 0.2 + 0.2 * (wl + ws));
        set("--o-glow-scale", 1);
        set("--o-ripple", 0);
        set("--o-shimmer", 0);
        set("--o-tx", 0, "%");
        set("--o-ty", 0, "%");
        setWarp(now, 0, 0);
        return;
      }

      const breath = Math.sin((t * Math.PI * 2) / 5);
      const idleScale = 1.015 + 0.03 * breath * Math.min(I, 1.5);
      const listenScale = 1 + 0.07 * amp * I + 0.008 * Math.sin(t * 2);
      const thinkScale = 0.985 + 0.012 * Math.sin(t * 1.5) * I;
      const speakIntensity = Math.min(I, 1.35);
      const speakScale = 1 + 0.035 * amp * speakIntensity + 0.012 * Math.sin(t * 1.1);
      const scale = wi * idleScale + wl * listenScale + wt * thinkScale + ws * speakScale;

      // Idle life: a soft squash and stretch, a slow sway and a gentle float.
      const calm = wi + 0.5 * wl;
      const wobble =
        ws * 0.012 * amp * speakIntensity * Math.sin(t * 2.3) +
        calm * 0.03 * I * Math.sin(t * 0.83 + 1.3);
      const skew =
        ws * 0.5 * amp * speakIntensity * Math.sin(t * 1.7) + calm * 1.3 * I * Math.sin(t * 0.47);
      const sway = calm * 2.6 * I * Math.sin(t * 0.31);
      const tx = (calm + 0.4 * wt) * 1.4 * I * Math.sin(t * 0.41);
      const ty = (calm + 0.4 * wt) * 2.2 * I * Math.sin(t * 0.63 + 0.8);
      const warp =
        wi * (0.09 + 0.03 * breath) +
        wl * (0.075 + 0.06 * amp) +
        wt * 0.115 +
        ws * (0.035 + 0.025 * amp);
      setWarp(now, warp * Math.min(I, 1.5), 0.55 + 0.5 * wt + 0.25 * ws + 0.3 * wl);

      // Keep her slow turn, with a gentler pace while she speaks.
      rot = (rot + dt * I * (5 * wi + 7 * wl + 18 * wt + 2.5 * ws)) % 360;

      const bright =
        1 + wt * 0.2 * Math.sin(t * 2.2) * Math.min(I, 1.4) + wl * 0.08 + ws * 0.1 * amp;
      const glow =
        wi * (0.24 + 0.06 * breath) +
        wl * (0.34 + 0.4 * amp) +
        wt * (0.2 + 0.1 * Math.sin(t * 2.2)) +
        ws * (0.22 + 0.18 * amp);
      const glowScale = wi * 1 + wl * 0.84 + wt * 0.95 + ws * (1 + 0.04 * amp);

      const grow = 0.55 + 0.45 * intro;
      set("--o-opacity", intro);
      set("--o-sx", scale * grow * (1 + wobble));
      set("--o-sy", scale * grow * (1 - wobble));
      set("--o-rot", rot + sway - 140 * (1 - intro), "deg");
      set("--o-skew", skew, "deg");
      set("--o-tx", tx, "%");
      set("--o-ty", ty, "%");
      set("--o-bright", bright);
      set("--o-glow", glow);
      set("--o-glow-scale", glowScale);
      set("--o-ripple", wl);
      set("--o-shimmer", wt * 0.75);
      set("--o-ripple-dur", 2.8 / Math.max(0.6, I), "s");
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <button ref={ref} type="button" className="orb" data-state={state} {...buttonProps}>
      <svg aria-hidden width="0" height="0" className="absolute">
        <filter
          id={filterId}
          x="-12%"
          y="-12%"
          width="124%"
          height="124%"
          colorInterpolationFilters="sRGB"
        >
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.0065"
            numOctaves="1"
            seed="7"
            result="noise"
          />
          <feOffset ref={offsetRef} in="noise" dx="0" dy="0" result="flow" />
          <feDisplacementMap
            ref={warpRef}
            in="SourceGraphic"
            in2="flow"
            scale="0"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </svg>
      <span className="orb-glow" aria-hidden />
      <span className="orb-ripples" aria-hidden>
        <span />
        <span />
        <span />
      </span>
      <span className="orb-body" aria-hidden>
        <img
          src={imageUrl}
          alt=""
          width={579}
          height={530}
          fetchPriority="high"
          draggable={false}
          style={{ filter: `url(#${filterId}) grayscale(1) brightness(1.5) contrast(1.08)` }}
        />
        <span className="orb-tint" />
        <span className="orb-shimmer" />
      </span>
    </button>
  );
}
