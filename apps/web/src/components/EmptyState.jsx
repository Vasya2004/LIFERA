'use client';

import { motion } from 'framer-motion';
import { Plus } from 'lucide-react';
import { BUTTON, BUTTON_SIZE } from '@/components/ui/styles';

const TYPE_EMOJI = {
  cinema: '🎬',
  movie: '🎬',
  documentary: '🎥',
  series: '📺',
  game: '🎮',
  thing: '📦',
  travel: '✈️',
  activity: '🏄',
};

export default function EmptyState({ type, onAdd }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="flex min-h-80 flex-col items-center justify-center rounded-3xl border border-dashed border-border px-6 py-20 text-center"
    >
      <span className="mb-5 block rounded-3xl bg-secondary p-5 text-5xl">{TYPE_EMOJI[type] || TYPE_EMOJI.movie}</span>
      <p className="mb-5 max-w-sm text-sm leading-6 text-muted-foreground">Здесь пока пусто. Добавьте первую запись, чтобы начать собирать свою коллекцию.</p>
      <button
        type="button"
        onClick={onAdd}
        className={`${BUTTON.primary} ${BUTTON_SIZE.md}`}
      >
        <Plus size={16} />
        Добавить
      </button>
    </motion.div>
  );
}
