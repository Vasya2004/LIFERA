"use client";

import { HOME_THEME_OPTIONS, useHomeTheme } from "@/hooks/useHomeTheme";
import { CARD } from "@/components/ui/styles";

/** Настройка оформления главной: светлая или тёмная версия (и фон-картинка к ней). */
export default function HomeThemeSettings() {
  const [theme, setTheme] = useHomeTheme();

  return (
    <section className={`${CARD} p-5`}>
      <h2 className="mb-1 text-sm font-semibold">Оформление главной</h2>
      <p className="mb-4 text-sm text-neutral-500">Светлая или тёмная версия главной страницы. Выбор хранится на этом устройстве.</p>

      <div className="flex flex-col gap-2" role="radiogroup" aria-label="Оформление главной">
        {HOME_THEME_OPTIONS.map((option) => (
          <label
            key={option.value}
            className={`flex cursor-pointer items-start gap-3 rounded-2xl border px-3.5 py-3 transition-colors ${
              theme === option.value ? "border-neutral-950 bg-neutral-50" : "border-neutral-200 hover:bg-neutral-50"
            }`}
          >
            <input type="radio" name="home-theme" value={option.value} checked={theme === option.value} onChange={() => setTheme(option.value)} className="mt-1" />
            <span>
              <span className="block text-sm font-medium">{option.label}</span>
              <span className="block text-xs text-neutral-500">{option.hint}</span>
            </span>
          </label>
        ))}
      </div>
    </section>
  );
}
