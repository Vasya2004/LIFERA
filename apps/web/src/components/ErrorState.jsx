'use client';

import { getQueryErrorInfo } from '@/lib/errors';

export default function ErrorState({ error, onRetry }) {
  const info = error
    ? getQueryErrorInfo(error)
    : { title: 'Ошибка' };

  return (
    <div className="flex flex-col items-center justify-center py-24 text-center">
      <p className="mb-6 text-2xl font-medium text-[var(--h-sub)]">{info.title}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="rounded-full bg-[linear-gradient(135deg,var(--h-accent-2),var(--h-accent))] px-5 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90"
        >
          Повторить
        </button>
      )}
    </div>
  );
}
