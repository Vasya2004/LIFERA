"use client";

import { useMemo } from "react";

const GOLD = "#FFC65C";

/** Предсказуемый генератор (mulberry32): частицы выглядят случайно, но не вызывают Math.random при отрисовке. */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Салют из частиц над кнопкой выполнения (ParticleBurst): круги, искры и конфетти цветами привычки. */
export function ParticleBurst({ start, end, seed = 1 }: { start: string; end: string; seed?: number }) {
  const particles = useMemo(() => {
    const random = seeded(seed * 2654435761);
    return Array.from({ length: 28 }, (_, i) => {
        const angle = random() * Math.PI * 2;
        const speed = 50 + random() * 90;
        const palette = [start, end, GOLD, start, end];
        return {
          dx: Math.cos(angle) * speed,
          dy: Math.sin(angle) * speed - 20,
          spin: (random() - 0.5) * 540,
          life: 0.9 + random() * 0.7,
          size: 4 + random() * 5,
          color: palette[Math.floor(random() * palette.length)],
          kind: i % 5 === 0 ? "spark" : i % 3 === 0 ? "confetti" : "dot",
        };
    });
  }, [start, end, seed]);
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0">
      {particles.map((p, i) => (
        <span
          key={i}
          className="hb-particle"
          style={
            {
              "--dx": `${p.dx}px`,
              "--dy": `${p.dy}px`,
              "--spin": `${p.spin}deg`,
              "--life": `${p.life}s`,
              width: p.kind === "confetti" ? p.size * 1.6 : p.size,
              height: p.size,
              background: p.color,
              borderRadius: p.kind === "dot" ? "9999px" : p.kind === "spark" ? "1px" : "2px",
            } as React.CSSProperties
          }
        />
      ))}
    </span>
  );
}

/** Конфетти по всему экрану, когда выполнены все привычки дня. */
export function Confetti({ seed = 7 }: { seed?: number }) {
  const pieces = useMemo(() => {
    const random = seeded(seed * 2654435761);
    return Array.from({ length: 70 }, () => ({
      left: random() * 100,
      delay: random() * 0.6,
      life: 1.8 + random() * 1.4,
      spin: (random() - 0.5) * 900,
      color: ["#7C5CFF", "#FF5CA6", "#38E1C4", "#FFC65C", "#5C9BFF"][Math.floor(random() * 5)],
    }));
  }, [seed]);
  return (
    <div aria-hidden="true">
      {pieces.map((p, i) => (
        <span
          key={i}
          className="hb-confetti"
          style={
            {
              left: `${p.left}%`,
              background: p.color,
              animationDelay: `${p.delay}s`,
              "--life": `${p.life}s`,
              "--spin": `${p.spin}deg`,
              borderRadius: 2,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}
