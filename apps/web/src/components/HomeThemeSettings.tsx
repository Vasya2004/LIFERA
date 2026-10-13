"use client";

import { Palette } from "lucide-react";
import { HOME_THEME_OPTIONS, useHomeTheme, type HomeTheme } from "@/hooks/useHomeTheme";
import { CARD } from "@/components/ui/styles";

/** Мини-превью фона для каждого варианта оформления. */
const PREVIEW: Record<HomeTheme, string> = {
  auto: "linear-gradient(90deg, #fbeee0 0 50%, #1a1410 50% 100%)",
  light: "linear-gradient(160deg, #fff4e6, #efd9c0)",
  dark: "linear-gradient(160deg, #3a2819, #0b0907)",
};

/** Настройка оформления: светлая, тёмная или как на устройстве. */
export default function HomeThemeSettings() {
  const [theme, setTheme] = useHomeTheme();

  return (
    <section className={`${CARD} h-rise p-5`}>
      <h2 className="mb-1 flex items-center gap-2.5 text-[13px] font-medium">
        <span className="h-tile">
          <Palette size={17} strokeWidth={1.8} />
        </span>
        Оформление
      </h2>
      <p className="h-sub mb-4 text-sm">Светлая или тёмная версия всего приложения. Выбор хранится на этом устройстве.</p>

      <div className="grid grid-cols-3 gap-2.5" role="radiogroup" aria-label="Оформление">
        {HOME_THEME_OPTIONS.map((option) => {
          const selected = theme === option.value;
          return (
            <label
              key={option.value}
              title={option.hint}
              className={`cursor-pointer rounded-2xl border p-2 text-center transition-colors ${
                selected ? "border-[var(--h-accent)] bg-[var(--h-chip)]" : "border-[var(--h-border)] hover:bg-[var(--h-chip)]"
              }`}
            >
              <input
                type="radio"
                name="home-theme"
                value={option.value}
                checked={selected}
                onChange={() => setTheme(option.value)}
                className="sr-only"
              />
              <span className="mb-1.5 block h-11 rounded-[10px] border border-[var(--h-border)]" style={{ background: PREVIEW[option.value] }} />
              <span className="block text-xs font-medium">{option.label}</span>
            </label>
          );
        })}
      </div>
    </section>
  );
}
