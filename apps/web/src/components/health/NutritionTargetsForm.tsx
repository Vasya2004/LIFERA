"use client";

import { useState } from "react";
import { BUTTON, BUTTON_SIZE, INPUT_CLASS } from "@/components/ui/styles";
import { parseNutritionTargets, suggestTargets, type NutritionTargets } from "@/lib/health-today";

const FIELDS: { key: keyof NutritionTargets; label: string; unit: string }[] = [
  { key: "kcal", label: "Калории", unit: "ккал" },
  { key: "protein_g", label: "Белки", unit: "г" },
  { key: "fat_g", label: "Жиры", unit: "г" },
  { key: "carbs_g", label: "Углеводы", unit: "г" },
];

/** Окно «Цели питания»: четыре числа на день и подсказка по весу. */
export default function NutritionTargetsForm({
  initial,
  weightKg,
  onSave,
  onCancel,
}: {
  initial: NutritionTargets | null;
  weightKg: number | null;
  onSave: (targets: NutritionTargets) => Promise<boolean>;
  onCancel: () => void;
}) {
  const [values, setValues] = useState<Record<keyof NutritionTargets, string>>({
    kcal: initial ? String(initial.kcal) : "",
    protein_g: initial ? String(initial.protein_g) : "",
    fat_g: initial ? String(initial.fat_g) : "",
    carbs_g: initial ? String(initial.carbs_g) : "",
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function suggest() {
    if (weightKg == null) return;
    const s = suggestTargets(weightKg);
    setValues({ kcal: String(s.kcal), protein_g: String(s.protein_g), fat_g: String(s.fat_g), carbs_g: String(s.carbs_g) });
    setError(null);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const parsed = parseNutritionTargets({
      kcal: Number(values.kcal),
      protein_g: Number(values.protein_g),
      fat_g: Number(values.fat_g),
      carbs_g: Number(values.carbs_g),
    });
    if (!parsed) {
      setError("Заполните все четыре поля числами больше нуля");
      return;
    }
    setBusy(true);
    const ok = await onSave(parsed);
    setBusy(false);
    if (!ok) setError("Не удалось сохранить, попробуйте ещё раз");
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <p className="h-sub text-sm">Дневные цели нужны, чтобы кольцо и шкалы показывали, сколько уже съедено.</p>
      <div className="grid grid-cols-2 gap-3">
        {FIELDS.map((field) => (
          <label key={field.key} className="block">
            <span className="mb-1 block text-sm font-medium">
              {field.label} <span className="h-sub font-normal">{field.unit}</span>
            </span>
            <input
              type="number"
              inputMode="numeric"
              min="1"
              step="1"
              value={values[field.key]}
              onChange={(e) => setValues((prev) => ({ ...prev, [field.key]: e.target.value }))}
              className={INPUT_CLASS}
            />
          </label>
        ))}
      </div>
      {weightKg != null && (
        <button type="button" onClick={suggest} className="h-chip px-4 py-2 text-sm font-medium">
          Подсказка по моему весу ({String(Math.round(weightKg * 10) / 10).replace(".", ",")} кг)
        </button>
      )}
      {error && <p className="text-sm text-[var(--h-danger)]">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="rounded-lg px-3 py-2 text-sm">
          Отмена
        </button>
        <button type="submit" disabled={busy} className={`${BUTTON.primary} ${BUTTON_SIZE.md}`}>
          {busy ? "Сохраняю…" : "Сохранить"}
        </button>
      </div>
    </form>
  );
}
