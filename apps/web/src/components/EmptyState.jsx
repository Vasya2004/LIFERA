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
      className="h-glass flex min-h-80 flex-col items-center justify-center px-6 py-16 text-center"
    >
      <span className="h-tile mb-5 !h-16 !w-16 !rounded-[20px] text-3xl">{TYPE_EMOJI[type] || TYPE_EMOJI.movie}</span>
      <p className="mb-1 font-medium">Здесь пока пусто</p>
      <p className="h-sub mb-5 max-w-sm text-sm leading-6">Добавьте первую запись, чтобы начать вести эту коллекцию.</p>
      <button type="button" onClick={onAdd} className={`${BUTTON.primary} ${BUTTON_SIZE.md}`}>
        <Plus size={16} />
        Добавить запись
      </button>
    </motion.div>
  );
}
