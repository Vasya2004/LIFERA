"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { BookOpen, Crown, Dumbbell, Flame, Heart, Mountain, Rocket, Star, Target, Trophy, Wallet, Zap, type LucideIcon } from "lucide-react";
import { resolveEmblem, tierStyle, type EmblemKey } from "@/lib/medals";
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
const MAX_TILT = 22;

/**
 * Объёмная медаль. Наклоняется вслед за указателем над ближайшим элементом с data-medal-host
 * (или над самой медалью) и в покое слегка покачивается. Рисунок эмблемы чеканный, по металлу бегает блик.
 */
export default function Medal3D({ tier, emblem, area = "other", size = 88, interactive = true }: { tier?: string | null; emblem?: string | null; area?: string; size?: number; interactive?: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const style = tierStyle(tier);
  const Icon = EMBLEM_ICONS[resolveEmblem(emblem, area)];

  useEffect(() => {
    const node = root.current;
    if (!node || !interactive) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const host = node.closest<HTMLElement>("[data-medal-host]") ?? node;
    const stage = node.querySelector<HTMLElement>(".md-stage");
    const sheen = node.querySelector<HTMLElement>(".md-sheen");
    if (!stage || !sheen) return;

    const onMove = (event: PointerEvent) => {
      const rect = node.getBoundingClientRect();
      const x = Math.max(-1, Math.min(1, (event.clientX - (rect.left + rect.width / 2)) / (rect.width * 1.4)));
      const y = Math.max(-1, Math.min(1, (event.clientY - (rect.top + rect.height / 2)) / (rect.height * 1.4)));
      node.classList.add("md-live");
      stage.style.setProperty("--ry", `${x * MAX_TILT}deg`);
      stage.style.setProperty("--rx", `${-y * MAX_TILT}deg`);
      sheen.style.setProperty("--mx", `${100 - (x + 1) * 80}%`);
    };
    const onLeave = () => {
      node.classList.remove("md-live");
      stage.style.removeProperty("--ry");
      stage.style.removeProperty("--rx");
      sheen.style.removeProperty("--mx");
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
  } as CSSProperties;

  return (
    <div className="md-wrap" style={vars} role="img" aria-label={`Медаль: ${style.label}`}>
      <div ref={root} className="md">
        <span className="md-glow" aria-hidden="true" />
        <div className="md-sway">
          <div className="md-stage">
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
          </div>
        </div>
      </div>
    </div>
  );
}

