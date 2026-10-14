"use client";

import { useEffect, useId, useRef, type CSSProperties } from "react";
import { BookOpen, Crown, Dumbbell, Flame, Heart, Mountain, Rocket, Star, Target, Trophy, Wallet, Zap, type LucideIcon } from "lucide-react";
import { awardShape, resolveEmblem, tierStyle, type EmblemKey } from "@/lib/medals";
import { SHAPES, type ShapeDef } from "./shapes";
import "@/styles/medal.css";

export const EMBLEM_ICONS: Record<EmblemKey, LucideIcon> = {
  trophy: Trophy,
  star: Star,
  flame: Flame,
  heart: Heart,
  rocket: Rocket,
  crown: Crown,
  mountain: Mountain,
  book: BookOpen,
  dumbbell: Dumbbell,
  wallet: Wallet,
  target: Target,
  bolt: Zap,
};

const EDGE_LAYERS = 6;
const AWARD_NAMES = { medal: "Медаль", cup: "Кубок", shield: "Щит", star: "Звезда", crown: "Корона", gem: "Кристалл" } as const;
const MAX_TILT = 22;

/**
 * Объёмная медаль. Наклоняется вслед за указателем над ближайшим элементом с data-medal-host
 * (или над самой медалью) и в покое слегка покачивается. Рисунок эмблемы чеканный, по металлу бегает блик.
 */
function ShapeAward({ def, Icon }: { def: ShapeDef; Icon: LucideIcon }) {
  const id = useId();
  const fills = def.parts.filter((p) => !p.stroke).map((p) => p.d).join(" ");
  const paint = (fill: string, stroke?: string) =>
    def.parts.map((part, i) =>
      part.stroke ? (
        <path key={i} d={part.d} fill="none" stroke={fill} strokeWidth={part.stroke} strokeLinecap="round" strokeLinejoin="round" />
      ) : (
        <path key={i} d={part.d} fill={fill} stroke={stroke ?? fill} strokeWidth={stroke ? 0.8 : 3} strokeLinejoin="round" />
      ),
    );
  return (
    <div className="md-shape">
      {Array.from({ length: EDGE_LAYERS }, (_, i) => (
        <svg key={i} viewBox="0 0 100 120" aria-hidden="true" style={{ transform: `translateZ(calc(var(--s) * ${-0.012 * (i + 1)}))` }}>
          {paint("var(--md-deep)")}
        </svg>
      ))}
      <svg viewBox="0 0 100 120" aria-hidden="true" style={{ transform: "translateZ(calc(var(--s) * 0.02))" }}>
        <defs>
          <linearGradient id={`${id}-m`} x1="0.1" y1="0" x2="0.9" y2="1">
            <stop offset="0" stopColor="var(--md-light)" />
            <stop offset="0.3" stopColor="var(--md-mid)" />
            <stop offset="0.55" stopColor="var(--md-dark)" />
            <stop offset="0.78" stopColor="var(--md-mid)" />
            <stop offset="1" stopColor="var(--md-light)" />
          </linearGradient>
          <linearGradient id={`${id}-r`} x1="0.2" y1="0" x2="0.8" y2="1">
            <stop offset="0" stopColor="var(--md-dark)" />
            <stop offset="0.55" stopColor="var(--md-mid)" />
            <stop offset="1" stopColor="var(--md-light)" />
          </linearGradient>
          <linearGradient id={`${id}-s`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#fff" stopOpacity="0" />
            <stop offset="0.5" stopColor="#fff" stopOpacity="0.95" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={`${id}-g`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0.5" />
            <stop offset="0.45" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <clipPath id={`${id}-c`}>
            <path d={fills} />
          </clipPath>
        </defs>
        {paint(`url(#${id}-m)`, "var(--md-deep)")}
        <path d={def.inset} fill={`url(#${id}-r)`} stroke="rgba(255,255,255,0.55)" strokeWidth="0.9" strokeLinejoin="round" />
        {def.facets && <path d={def.facets} fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="0.8" strokeLinejoin="round" />}
        <g clipPath={`url(#${id}-c)`}>
          <rect x="-4" y="0" width="100" height="60" fill={`url(#${id}-g)`} />
          <rect className="md-sheen-bar" x="-30" y="-20" width="34" height="170" fill={`url(#${id}-s)`} transform="rotate(18 50 60)" />
        </g>
      </svg>
      <span className="md-shape-icon" style={{ left: `${def.icon.x}%`, top: `${(def.icon.y / 120) * 100}%`, width: `calc(var(--s) * ${def.icon.size})`, height: `calc(var(--s) * ${def.icon.size})` }}>
        <Icon className="md-icon" strokeWidth={2.3} aria-hidden="true" />
      </span>
    </div>
  );
}

export default function Medal3D({ tier, emblem, area = "other", award, size = 88, interactive = true }: { tier?: string | null; emblem?: string | null; area?: string; award?: string | null; size?: number; interactive?: boolean }) {
  const shape = awardShape(award);
  const root = useRef<HTMLDivElement>(null);
  const style = tierStyle(tier);
  const Icon = EMBLEM_ICONS[resolveEmblem(emblem, area)];

  useEffect(() => {
    const node = root.current;
    if (!node || !interactive) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const host = node.closest<HTMLElement>("[data-medal-host]") ?? node;
    const stage = node.querySelector<HTMLElement>(".md-stage");
    if (!stage) return;

    const onMove = (event: PointerEvent) => {
      const rect = node.getBoundingClientRect();
      const x = Math.max(-1, Math.min(1, (event.clientX - (rect.left + rect.width / 2)) / (rect.width * 1.4)));
      const y = Math.max(-1, Math.min(1, (event.clientY - (rect.top + rect.height / 2)) / (rect.height * 1.4)));
      node.classList.add("md-live");
      stage.style.setProperty("--ry", `${x * MAX_TILT}deg`);
      stage.style.setProperty("--rx", `${-y * MAX_TILT}deg`);
      node.style.setProperty("--mx", `${100 - (x + 1) * 80}%`);
      node.style.setProperty("--sx", `${-60 + (x + 1) * 110}px`);
    };
    const onLeave = () => {
      node.classList.remove("md-live");
      stage.style.removeProperty("--ry");
      stage.style.removeProperty("--rx");
      node.style.removeProperty("--mx");
      node.style.removeProperty("--sx");
    };
    host.addEventListener("pointermove", onMove);
    host.addEventListener("pointerleave", onLeave);
    return () => {
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerleave", onLeave);
    };
  }, [interactive]);

  const vars = {
    "--s": `${size}px`,
    "--md-light": style.light,
    "--md-mid": style.mid,
    "--md-dark": style.dark,
    "--md-deep": style.deep,
    "--md-rb1": style.ribbon[0],
    "--md-rb2": style.ribbon[1],
    "--md-glow": style.glow,
    "--mh": shape === "medal" ? 1.5 : 1.32,
    "--gy": shape === "medal" ? 1 : 0.64,
  } as CSSProperties;

  return (
    <div className="md-wrap" style={vars} role="img" aria-label={`${AWARD_NAMES[shape]}: ${style.label}`}>
      <div ref={root} className="md">
        <span className="md-glow" aria-hidden="true" />
        <div className="md-sway">
          <div className="md-stage">
            {shape !== "medal" ? (
              <ShapeAward def={SHAPES[shape]} Icon={Icon} />
            ) : (
              <>
              <span className="md-ribbon" aria-hidden="true">
                <i />
                <i />
              </span>
              <div className="md-coin">
                {Array.from({ length: EDGE_LAYERS }, (_, i) => (
                  <span key={i} className="md-edge" style={{ transform: `translateZ(calc(var(--s) * ${-0.012 * (i + 1)}))` }} />
                ))}
                <div className="md-face">
                  <span className="md-reeds" />
                  <span className="md-rim" />
                  <span className="md-inner">
                    <Icon className="md-icon" strokeWidth={2.2} aria-hidden="true" />
                  </span>
                  <span className="md-gloss" />
                  <span className="md-sheen" />
                </div>
              </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

