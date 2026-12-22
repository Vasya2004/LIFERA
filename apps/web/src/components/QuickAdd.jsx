'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { BookOpenText, CheckCircle2, Dumbbell, HeartPulse, Moon, Play, Utensils } from 'lucide-react';
import Modal from '@/components/ui/Modal';
import { MealForm, MetricForm, SleepForm, WorkoutForm } from '@/components/health/HealthForms';
import { PracticeForm } from '@/components/skills/SkillForms';
import { useArchiveItems } from '@/hooks/useArchive';
import { useSkills } from '@/hooks/useSkills';
import { journalApi } from '@/lib/journal';
import { createClient } from '@/lib/supabase/client';
import { localSessionUserId, executeOrQueue } from '@/lib/offline/operations';
import { readSnapshot, writeSnapshot } from '@/lib/offline/idb';
import { todayISO } from '@/lib/doit-dates';
import { BUTTON, BUTTON_SIZE, INPUT_CLASS } from '@/components/ui/styles';

const ACTIONS = [
  { key: 'journal', label: 'Мысль', Icon: BookOpenText, target: '/journal' },
  { key: 'metric', label: 'Показатель', Icon: HeartPulse, target: '/health' },
  { key: 'habit', label: 'Привычка', Icon: CheckCircle2, target: '/doit/dashboard' },
  { key: 'meal', label: 'Еда', Icon: Utensils, target: '/health' },
  { key: 'workout', label: 'Тренировка', Icon: Dumbbell, target: '/health' },
  { key: 'sleep', label: 'Сон', Icon: Moon, target: '/health' },
  { key: 'practice', label: 'Практика', Icon: Play, target: '/skills' },
];

const TITLES = {
  menu: 'Быстрая запись',
  meal: 'Добавить еду',
  workout: 'Добавить тренировку',
  sleep: 'Записать сон',
  pick: 'Практика: какой навык?',
  practice: 'Практика',
  journal: 'Мысль в дневник',
  metric: 'Показатель здоровья',
  habit: 'Новая привычка',
};

function JournalQuickForm({ onSaved, onCancel }) {
  const [body, setBody] = useState('');
  const [saving, setSaving] = useState(false);
  return <form className="space-y-3" onSubmit={async (event) => {
    event.preventDefault();
    if (!body.trim()) return;
    setSaving(true);
    try {
      await journalApi.create({ title: '', body: body.trim(), mood: null, occurred_on: todayISO(), tags: [] });
      onSaved();
    } finally { setSaving(false); }
  }}>
    <textarea autoFocus value={body} onChange={(event) => setBody(event.target.value)} rows={6} placeholder="Что сейчас хочется сохранить?" className={`${INPUT_CLASS} resize-none`} />
    <div className="flex justify-end gap-2"><button type="button" onClick={onCancel} className={`${BUTTON.secondary} ${BUTTON_SIZE.sm}`}>Отмена</button><button disabled={saving || !body.trim()} className={`${BUTTON.primary} ${BUTTON_SIZE.sm}`}>{saving ? 'Сохраняю…' : 'Сохранить'}</button></div>
  </form>;
}

function HabitQuickForm({ onSaved, onCancel }) {
  const [title, setTitle] = useState('');
  const [icon, setIcon] = useState('⭐️');
  const [saving, setSaving] = useState(false);
  return <form className="space-y-3" onSubmit={async (event) => {
    event.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      const supabase = createClient();
      const userId = await localSessionUserId(supabase);
      const now = new Date().toISOString();
      const row = { id: crypto.randomUUID(), user_id: userId, title: title.trim(), description: null, icon: icon.trim() || null, color: '#ff6b35', weekdays: [0, 1, 2, 3, 4, 5, 6], reminder_time: null, sort_order: 0, is_archived: false, created_at: now, updated_at: now };
      await executeOrQueue(
        { userId, table: 'daily_habits', operation: 'insert', recordId: row.id, payload: row, dedupeKey: `habit:${row.id}` },
        async () => { const { data, error } = await supabase.from('daily_habits').insert(row).select().single(); if (error) throw error; return data; }, row,
      );
      const cached = await readSnapshot('habits:list', userId) ?? [];
      await writeSnapshot('habits:list', [...cached, row], userId);
      onSaved();
    } finally { setSaving(false); }
  }}>
    <div className="grid grid-cols-[4.5rem_1fr] gap-2"><input aria-label="Иконка" value={icon} onChange={(event) => setIcon(event.target.value.slice(0, 2))} className={INPUT_CLASS} /><input autoFocus value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Название привычки" className={INPUT_CLASS} /></div>
    <p className="h-sub text-xs">По умолчанию — каждый день. Расписание можно изменить в карточке привычки.</p>
    <div className="flex justify-end gap-2"><button type="button" onClick={onCancel} className={`${BUTTON.secondary} ${BUTTON_SIZE.sm}`}>Отмена</button><button disabled={saving || !title.trim()} className={`${BUTTON.primary} ${BUTTON_SIZE.sm}`}>{saving ? 'Сохраняю…' : 'Добавить'}</button></div>
  </form>;
}

/** Быстрая запись (еда, тренировка, сон, практика). На телефоне открывается из «острова» меню, на компьютере из поиска ⌘K. */
export default function QuickAdd() {
  const router = useRouter();
  const pathname = usePathname();
  const skills = useSkills();
  const archive = useArchiveItems();
  const [step, setStep] = useState(null); // null — закрыто, иначе ключ из TITLES
  const [skill, setSkill] = useState(null);

  const activeSkills = (skills.data ?? []).filter((s) => s.status === 'active');
  const materials = (archive.data ?? []).filter((item) => item.type === 'book' || item.type === 'podcast');

  // Быстрый поиск (⌘K) просит открыть нужную форму тем же окном, что и кнопка «+»
  useEffect(() => {
    function onQuick(event) {
      const quick = event.detail?.quick;
      if (quick === 'menu') setStep('menu');
      else if (quick === 'practice') setStep('pick');
      else if (ACTIONS.some((action) => action.key === quick)) setStep(quick);
    }
    window.addEventListener('lifera:quick-add', onQuick);
    return () => window.removeEventListener('lifera:quick-add', onQuick);
  }, []);

  function close() {
    setStep(null);
    setSkill(null);
  }

  /** Локальная запись уже попала в кэш; переход не ждёт сеть и не перезагружает WebView. */
  function saved(target) {
    close();
    if (pathname !== target) router.push(target);
  }

  return (
    <>
      <Modal open={step !== null} onClose={close} title={step ? TITLES[step] : ''}>
        {step === 'menu' && (
          <div className="grid grid-cols-2 gap-2">
            {ACTIONS.map(({ key, label, Icon }) => (
              <button
                key={key}
                type="button"
                onClick={() => setStep(key === 'practice' ? 'pick' : key)}
                className="flex h-20 flex-col items-center justify-center gap-1.5 rounded-xl border text-sm"
              >
                <Icon size={22} />
                {label}
              </button>
            ))}
          </div>
        )}

        {step === 'meal' && <MealForm onCancel={close} onSaved={() => saved('/health')} />}
        {step === 'metric' && <MetricForm onCancel={close} onSaved={() => saved('/health')} />}
        {step === 'workout' && <WorkoutForm onCancel={close} onSaved={() => saved('/health')} />}
        {step === 'sleep' && <SleepForm onCancel={close} onSaved={() => saved('/health')} />}
        {step === 'journal' && <JournalQuickForm onCancel={close} onSaved={() => saved('/journal')} />}
        {step === 'habit' && <HabitQuickForm onCancel={close} onSaved={() => saved('/doit/dashboard')} />}

        {step === 'pick' &&
          (activeSkills.length === 0 ? (
            <p className="text-sm text-[var(--h-sub)]">
              Пока нет активных навыков.{' '}
              <Link href="/skills" onClick={close} className="underline">
                Добавьте навык
              </Link>
              .
            </p>
          ) : (
            <ul className="space-y-2">
              {activeSkills.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setSkill(item);
                      setStep('practice');
                    }}
                    className="w-full rounded-xl border px-3 py-3 text-left text-sm"
                  >
                    {item.title}
                  </button>
                </li>
              ))}
            </ul>
          ))}

        {step === 'practice' && skill && (
          <PracticeForm skill={skill} materials={materials} onCancel={close} onSaved={() => saved('/skills')} />
        )}
      </Modal>
    </>
  );
}
