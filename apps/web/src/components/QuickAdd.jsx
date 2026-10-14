'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Dumbbell, Moon, Play, Plus, Utensils } from 'lucide-react';
import Modal from '@/components/ui/Modal';
import { MealForm, SleepForm, WorkoutForm } from '@/components/health/HealthForms';
import { PracticeForm } from '@/components/skills/SkillForms';
import { useArchiveItems } from '@/hooks/useArchive';
import { clearHealthCache } from '@/hooks/useHealth';
import { clearSkillsCache, useSkills } from '@/hooks/useSkills';

const ACTIONS = [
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
};

/** Кнопка «+» на телефоне: самые частые записи без захода в раздел. */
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
      if (quick === 'practice') setStep('pick');
      else if (quick === 'meal' || quick === 'workout' || quick === 'sleep') setStep(quick);
    }
    window.addEventListener('lifera:quick-add', onQuick);
    return () => window.removeEventListener('lifera:quick-add', onQuick);
  }, []);

  function close() {
    setStep(null);
    setSkill(null);
  }

  /** После записи сбрасываем кэш и показываем раздел с новой записью (на той же странице перезагружаем её). */
  function saved(target) {
    clearHealthCache();
    clearSkillsCache();
    close();
    if (pathname === target) window.location.reload();
    else router.push(target);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setStep('menu')}
        aria-label="Быстрая запись"
        className={`fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] right-4 z-30 h-14 w-14 items-center justify-center rounded-full bg-[linear-gradient(135deg,var(--h-accent-2),var(--h-accent))] text-white shadow-lg md:hidden ${
          // на «Привычках» кнопка закрывала бы отметки: там своя кнопка «Добавить»
          pathname.startsWith('/doit') ? 'hidden' : 'flex'
        }`}
      >
        <Plus size={26} />
      </button>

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
        {step === 'workout' && <WorkoutForm onCancel={close} onSaved={() => saved('/health')} />}
        {step === 'sleep' && <SleepForm onCancel={close} onSaved={() => saved('/health')} />}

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
