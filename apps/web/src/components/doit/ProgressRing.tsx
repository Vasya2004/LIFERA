"use client";

import { useId } from "react";
import { BRAND } from "@/lib/habitly";

/** Кольцо прогресса (ProgressRing.swift): заполняется плавно, концы скруглены, дорожка серая 12%. */
export default function ProgressRing({
  progress,
  size,
  lineWidth,
  start = BRAND.start,
  end = BRAND.end,
  className,
}: {
  progress: number;
  size: number;
  lineWidth: number;
  start?: string;
  end?: string;
  className?: string;
}) {
  const id = useId();
  const clamped = Math.min(Math.max(progress, 0), 1);
  const radius = (size - lineWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className={className} aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={start} />
          <stop offset="1" stopColor={end} />
        </linearGradient>
      </defs>
      <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="rgba(128,128,128,0.12)" strokeWidth={lineWidth} />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke={`url(#${id})`}
        strokeWidth={lineWidth}
        strokeLinecap="round"
        strokeDasharray={`${circumference * clamped} ${circumference}`}
        strokeOpacity={clamped > 0 ? 1 : 0}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
        style={{ transition: "stroke-dasharray 0.5s cubic-bezier(0.3, 1.2, 0.5, 1)" }}
      />
    </svg>
  );
}
