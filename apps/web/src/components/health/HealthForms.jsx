'use client';

import { INPUT_CLASS, BUTTON, BUTTON_SIZE } from '@/components/ui/styles';
import { useState } from 'react';
import { metricApi, mealApi, workoutApi } from '@/lib/health';
import { healthProfileRepository } from '@/lib/health-foundation-api';
import { METRICS, MEAL_TYPES, WORKOUT_KINDS } from '@/lib/health-catalog';
import { todayISO } from '@/lib/doit-dates';

const INPUT = INPUT_CLASS;
const LABEL = 'mb-1 block text-sm font-medium';

function num(value) {
  return value === '' || value == null ? null : Number(value);
}

function Field({ label, children }) {
  return (
    <div>
      <label className={LABEL}>{label}</label>
      {children}
    </div>
  );
}

function NumberInput({ value, onChange, step = '1', placeholder }) {
  return (
    <input
      type="number"
      inputMode="decimal"
      step={step}
      min="0"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className={INPUT}
    />
  );
}

function FormShell({ onSubmit, onCancel, error, saving, children }) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      className="space-y-4"
    >
      {children}
      {error && <p className="text-sm text-[var(--h-danger)]">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="rounded-lg px-3 py-2 text-sm">
          Отмена
        </button>
        <button
          type="submit"
          disabled={saving}
          className={`${BUTTON.primary} ${BUTTON_SIZE.md}`}
        >
          {saving ? 'Сохраняю…' : 'Сохранить'}
        </button>
      </div>
    </form>
  );
}

/** Общая обвязка: проверка, сохранение, показ ошибки. */
function useSubmit(validateAndSave, onSaved) {
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  async function submit() {
    setError(null);
    setSaving(true);
    try {
      const message = await validateAndSave();
      if (message) {
        setError(message);
        return;
      }
      onSaved();
    } catch (err) {
      console.error('Health save failed:', err);
      setError('Не удалось сохранить. Попробуйте ещё раз.');
    } finally {
      setSaving(false);
    }
  }

  return { error, saving, submit };
}

export function SleepForm({ onSaved, onCancel }) {
  const [day, setDay] = useState(todayISO());
  const [hours, setHours] = useState('');
  const [deep, setDeep] = useState('');
  const [rem, setRem] = useState('');

  const { error, saving, submit } = useSubmit(async () => {
    const total = num(hours);
    const deepHours = num(deep);
    const remHours = num(rem);
    if (!total || total <= 0 || total > 24) return 'Укажите длительность сна от 0 до 24 часов';
    if ((deepHours ?? 0) + (remHours ?? 0) > total) {
      return 'Глубокий сон и REM вместе не могут быть дольше всего сна';
    }
    const jobs = [metricApi.save({ day, metric: 'sleep_hours', value: total, unit: 'ч' })];
    if (deepHours != null) {
      jobs.push(metricApi.save({ day, metric: 'sleep_deep_hours', value: deepHours, unit: 'ч' }));
    }
    if (remHours != null) {
      jobs.push(metricApi.save({ day, metric: 'sleep_rem_hours', value: remHours, unit: 'ч' }));
    }
    await Promise.all(jobs);
    return null;
  }, onSaved);

  return (
    <FormShell onSubmit={submit} onCancel={onCancel} error={error} saving={saving}>
      <Field label="Ночь, которая закончилась в день">
        <input type="date" value={day} onChange={(e) => setDay(e.target.value)} className={INPUT} />
      </Field>
      <Field label="Сколько спали, часов">
        <NumberInput value={hours} onChange={setHours} step="0.05" placeholder="7.5" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Глубокий сон, часов">
          <NumberInput value={deep} onChange={setDeep} step="0.05" />
        </Field>
        <Field label="REM, часов">
          <NumberInput value={rem} onChange={setRem} step="0.05" />
        </Field>
      </div>
    </FormShell>
  );
}

export function MindfulnessPracticeForm({ onSaved, onCancel, existingMinutes = 0, existingStress = null, suggestedKind = 'Медитация' }) {
  const [day, setDay] = useState(todayISO());
  const [minutes, setMinutes] = useState('');
  const [stress, setStress] = useState(existingStress == null ? '' : String(existingStress));
  const [kind, setKind] = useState(suggestedKind);

  const { error, saving, submit } = useSubmit(async () => {
    const practiceMinutes = num(minutes);
    const stressLevel = num(stress);
    if ((practiceMinutes == null || practiceMinutes <= 0) && stressLevel == null) {
      return 'Добавьте длительность практики или отметьте своё состояние';
    }
    if (practiceMinutes != null && (practiceMinutes <= 0 || practiceMinutes > 240)) {
      return 'Длительность практики — от 1 до 240 минут';
    }
    if (stressLevel != null && (!Number.isInteger(stressLevel) || stressLevel < 1 || stressLevel > 5)) {
      return 'Уровень напряжения — целое число от 1 до 5';
    }
    const jobs = [];
    if (practiceMinutes != null) {
      const accumulatedMinutes = day === todayISO() ? Number(existingMinutes) : 0;
      jobs.push(metricApi.save({
        day,
        metric: 'mindful_min',
        value: accumulatedMinutes + practiceMinutes,
        unit: 'мин',
        note: kind,
      }));
    }
    if (stressLevel != null) jobs.push(metricApi.save({ day, metric: 'stress_level', value: stressLevel, unit: 'из 5' }));
    await Promise.all(jobs);
    return null;
  }, onSaved);

  return (
    <FormShell onSubmit={submit} onCancel={onCancel} error={error} saving={saving}>
      <Field label="Дата">
        <input type="date" value={day} onChange={(event) => setDay(event.target.value)} className={INPUT} />
      </Field>
      <Field label="Практика">
        <select value={kind} onChange={(event) => setKind(event.target.value)} className={INPUT}>
          <option>Медитация</option>
          <option>Дыхательная практика</option>
          <option>Прогулка без телефона</option>
          <option>Свободная практика</option>
        </select>
      </Field>
      <Field label="Сколько минут уделили себе">
        <NumberInput value={minutes} onChange={setMinutes} step="1" placeholder="10" />
      </Field>
      <Field label="Насколько сейчас напряжённо — от 1 до 5">
        <select value={stress} onChange={(event) => setStress(event.target.value)} className={INPUT}>
          <option value="">Не отмечать</option>
          <option value="1">1 — спокойно</option>
          <option value="2">2 — легко</option>
          <option value="3">3 — заметно</option>
          <option value="4">4 — напряжённо</option>
          <option value="5">5 — очень напряжённо</option>
        </select>
      </Field>
    </FormShell>
  );
}

export function MealForm({ onSaved, onCancel, initial = null }) {
  const [form, setForm] = useState({
    eaten_on: initial?.eaten_on ?? todayISO(),
    meal_type: initial?.meal_type ?? '',
    description: initial?.description ?? '',
    kcal: initial?.kcal ?? '',
    protein_g: initial?.protein_g ?? '',
    fat_g: initial?.fat_g ?? '',
    carbs_g: initial?.carbs_g ?? '',
  });
  const set = (key) => (value) => setForm((prev) => ({ ...prev, [key]: value }));

  const { error, saving, submit } = useSubmit(async () => {
    if (!form.description.trim()) return 'Опишите, что вы съели';
    const payload = {
      eaten_on: form.eaten_on,
      meal_type: form.meal_type || null,
      description: form.description.trim(),
      kcal: num(form.kcal),
      protein_g: num(form.protein_g),
      fat_g: num(form.fat_g),
      carbs_g: num(form.carbs_g),
    };
    if (initial?.id) await mealApi.update(initial.id, payload);
    else await mealApi.create(payload);
    return null;
  }, onSaved);

  return (
    <FormShell onSubmit={submit} onCancel={onCancel} error={error} saving={saving}>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Дата">
          <input
            type="date"
            value={form.eaten_on}
            onChange={(e) => set('eaten_on')(e.target.value)}
            className={INPUT}
          />
        </Field>
        <Field label="Приём пищи">
          <select
            value={form.meal_type}
            onChange={(e) => set('meal_type')(e.target.value)}
            className={INPUT}
          >
            <option value="">Не указан</option>
            {MEAL_TYPES.map((type) => (
              <option key={type.key} value={type.key}>
                {type.label}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="Что съели">
        <input
          value={form.description}
          onChange={(e) => set('description')(e.target.value)}
          placeholder="Гречка с курицей"
          className={INPUT}
        />
      </Field>
      <Field label="Калории, ккал">
        <NumberInput value={form.kcal} onChange={set('kcal')} step="1" />
      </Field>
      <div className="grid grid-cols-3 gap-3">
        <Field label="Белки, г">
          <NumberInput value={form.protein_g} onChange={set('protein_g')} step="0.1" />
        </Field>
        <Field label="Жиры, г">
          <NumberInput value={form.fat_g} onChange={set('fat_g')} step="0.1" />
        </Field>
        <Field label="Углеводы, г">
          <NumberInput value={form.carbs_g} onChange={set('carbs_g')} step="0.1" />
        </Field>
      </div>
    </FormShell>
  );
}

export function NutritionTargetsForm({ onSaved, onCancel, initial = null }) {
  const [form, setForm] = useState({
    calorie_target: initial?.calorie_target ?? '',
    protein_target_g: initial?.protein_target_g ?? '',
    fat_target_g: initial?.fat_target_g ?? '',
    carbs_target_g: initial?.carbs_target_g ?? '',
  });
  const set = (key) => (value) => setForm((prev) => ({ ...prev, [key]: value }));

  const { error, saving, submit } = useSubmit(async () => {
    const calorieTarget = num(form.calorie_target);
    const proteinTarget = num(form.protein_target_g);
    const fatTarget = num(form.fat_target_g);
    const carbsTarget = num(form.carbs_target_g);
    if (calorieTarget != null && (calorieTarget < 500 || calorieTarget > 10000)) return 'Ориентир калорий — от 500 до 10 000 ккал';
    if ([proteinTarget, fatTarget, carbsTarget].some((value) => value != null && (value < 0 || value > 2000))) return 'Проверьте значения БЖУ';
    await healthProfileRepository.upsert({
      calorie_target: calorieTarget,
      protein_target_g: proteinTarget,
      fat_target_g: fatTarget,
      carbs_target_g: carbsTarget,
    });
    return null;
  }, onSaved);

  return (
    <FormShell onSubmit={submit} onCancel={onCancel} error={error} saving={saving}>
      <p className="h-sub text-sm">Это личные ориентиры, а не обязательная оценка дня. Любое поле можно оставить пустым.</p>
      <Field label="Калории в день, ккал">
        <NumberInput value={form.calorie_target} onChange={set('calorie_target')} step="10" placeholder="2200" />
      </Field>
      <div className="grid grid-cols-3 gap-3">
        <Field label="Белки, г">
          <NumberInput value={form.protein_target_g} onChange={set('protein_target_g')} step="1" placeholder="120" />
        </Field>
        <Field label="Жиры, г">
          <NumberInput value={form.fat_target_g} onChange={set('fat_target_g')} step="1" placeholder="70" />
        </Field>
        <Field label="Углеводы, г">
          <NumberInput value={form.carbs_target_g} onChange={set('carbs_target_g')} step="1" placeholder="250" />
        </Field>
      </div>
    </FormShell>
  );
}

export function NutritionExtrasForm({ onSaved, onCancel, day: initialDay, initialWater = null, initialCaffeine = null }) {
  const [day, setDay] = useState(initialDay ?? todayISO());
  const [water, setWater] = useState(initialWater ?? '');
  const [caffeine, setCaffeine] = useState(initialCaffeine ?? '');

  const { error, saving, submit } = useSubmit(async () => {
    const waterMl = num(water);
    const caffeineMg = num(caffeine);
    if (waterMl == null && caffeineMg == null) return 'Укажите воду или кофеин';
    if (waterMl != null && waterMl > 15000) return 'Проверьте количество воды';
    if (caffeineMg != null && caffeineMg > 2000) return 'Проверьте количество кофеина';
    const jobs = [];
    if (waterMl != null) jobs.push(metricApi.save({ day, metric: 'water_ml', value: waterMl, unit: 'мл' }));
    if (caffeineMg != null) jobs.push(metricApi.save({ day, metric: 'caffeine_mg', value: caffeineMg, unit: 'мг' }));
    await Promise.all(jobs);
    return null;
  }, onSaved);

  return (
    <FormShell onSubmit={submit} onCancel={onCancel} error={error} saving={saving}>
      <Field label="Дата">
        <input type="date" value={day} onChange={(event) => setDay(event.target.value)} className={INPUT} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Вода, мл">
          <NumberInput value={water} onChange={setWater} step="50" placeholder="1500" />
        </Field>
        <Field label="Кофеин, мг">
          <NumberInput value={caffeine} onChange={setCaffeine} step="10" placeholder="80" />
        </Field>
      </div>
      <p className="h-sub text-xs">Указывайте итог за выбранный день. Повторное сохранение обновит значение, не создавая дубль.</p>
    </FormShell>
  );
}

export function WorkoutForm({ onSaved, onCancel, initial = null }) {
  const [form, setForm] = useState({
    performed_on: initial?.performed_on ?? todayISO(),
    kind: initial?.kind ?? 'run',
    title: initial?.title ?? '',
    duration_min: initial?.duration_min ?? '',
    distance_km: initial?.distance_km ?? '',
    kcal: initial?.kcal ?? '',
    avg_hr: initial?.avg_hr ?? '',
    rpe: initial?.rpe ?? '',
    note: initial?.note ?? '',
  });
  const set = (key) => (value) => setForm((prev) => ({ ...prev, [key]: value }));

  const { error, saving, submit } = useSubmit(async () => {
    const duration = num(form.duration_min);
    const rpe = num(form.rpe);
    if (!duration || duration <= 0) return 'Укажите длительность тренировки в минутах';
    if (rpe != null && (!Number.isInteger(rpe) || rpe < 1 || rpe > 10)) {
      return 'Тяжесть — целое число от 1 до 10';
    }
    const payload = {
      performed_on: form.performed_on,
      kind: form.kind,
      title: form.title.trim() || null,
      duration_min: duration,
      distance_km: num(form.distance_km),
      kcal: num(form.kcal),
      avg_hr: num(form.avg_hr),
      rpe,
      note: form.note.trim() || null,
    };
    if (initial?.id) await workoutApi.update(initial.id, payload);
    else await workoutApi.create(payload);
    return null;
  }, onSaved);

  return (
    <FormShell onSubmit={submit} onCancel={onCancel} error={error} saving={saving}>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Дата">
          <input
            type="date"
            value={form.performed_on}
            onChange={(e) => set('performed_on')(e.target.value)}
            className={INPUT}
          />
        </Field>
        <Field label="Вид">
          <select value={form.kind} onChange={(e) => set('kind')(e.target.value)} className={INPUT}>
            {WORKOUT_KINDS.map((kind) => (
              <option key={kind.key} value={kind.key}>
                {kind.label}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="Название (необязательно)">
        <input
          value={form.title}
          onChange={(e) => set('title')(e.target.value)}
          placeholder="Утренняя пробежка"
          className={INPUT}
        />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Длительность, минут">
          <NumberInput value={form.duration_min} onChange={set('duration_min')} step="1" />
        </Field>
        <Field label="Дистанция, км">
          <NumberInput value={form.distance_km} onChange={set('distance_km')} step="0.01" />
        </Field>
        <Field label="Калории, ккал">
          <NumberInput value={form.kcal} onChange={set('kcal')} step="1" />
        </Field>
        <Field label="Средний пульс">
          <NumberInput value={form.avg_hr} onChange={set('avg_hr')} step="1" />
        </Field>
      </div>
      <Field label="Тяжесть, от 1 до 10">
        <NumberInput value={form.rpe} onChange={set('rpe')} step="1" />
      </Field>
      <Field label="Заметка">
        <input value={form.note} onChange={(e) => set('note')(e.target.value)} className={INPUT} />
      </Field>
    </FormShell>
  );
}

export function MetricForm({ onSaved, onCancel }) {
  const [day, setDay] = useState(todayISO());
  const [metric, setMetric] = useState(METRICS[0].key);
  const [value, setValue] = useState('');
  const def = METRICS.find((item) => item.key === metric) ?? METRICS[0];

  const { error, saving, submit } = useSubmit(async () => {
    const parsed = num(value);
    if (parsed == null || parsed < 0) return 'Введите число';
    await metricApi.save({ day, metric: def.key, value: parsed, unit: def.unit });
    return null;
  }, onSaved);

  return (
    <FormShell onSubmit={submit} onCancel={onCancel} error={error} saving={saving}>
      <Field label="Показатель">
        <select value={metric} onChange={(e) => setMetric(e.target.value)} className={INPUT}>
          {METRICS.map((item) => (
            <option key={item.key} value={item.key}>
              {item.label}
            </option>
          ))}
        </select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Дата">
          <input type="date" value={day} onChange={(e) => setDay(e.target.value)} className={INPUT} />
        </Field>
        <Field label={`Значение, ${def.unit}`}>
          <NumberInput value={value} onChange={setValue} step={def.step} />
        </Field>
      </div>
    </FormShell>
  );
}
