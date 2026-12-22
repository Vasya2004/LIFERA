'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, BookHeart } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

export default function HealthDiaryCard() {
  const [latest, setLatest] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    (async () => {
      const { data, error } = await createClient().from('health_diary_entries').select('occurred_on,title').order('occurred_on', { ascending: false }).order('created_at', { ascending: false }).limit(1).maybeSingle();
      if (active) { setLatest(data); setFailed(Boolean(error)); }
    })();
    return () => { active = false; };
  }, []);
  return <Link href="/health/diary" className="h-glass mb-5 flex items-center gap-4 p-4 transition-opacity hover:opacity-80"><BookHeart size={22} /><div className="min-w-0 flex-1"><p className="font-medium">Дневник здоровья</p><p className="h-sub mt-1 truncate text-sm">{failed ? 'Открыть дневник' : latest ? `${new Date(`${latest.occurred_on}T12:00:00`).toLocaleDateString('ru-RU')} · ${latest.title}` : 'Симптомы и заметки о самочувствии'}</p></div><ArrowRight size={18} /></Link>;
}
