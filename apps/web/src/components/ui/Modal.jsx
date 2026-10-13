'use client';

import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

/** Окно выносится в корень каркаса: иначе страница с собственным слоем перекрывает его нижней панелью телефона. */
export function overlayRoot() {
  return typeof document === 'undefined' ? null : document.querySelector('.glass-root');
}

export default function Modal({ open, onClose, title, children }) {
  if (!open) return null;

  const overlay = (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-4 backdrop-blur-sm sm:items-center"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-md overflow-y-auto h-modal rounded-3xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="flex items-center justify-between border-b border-[var(--h-border)] p-4">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--h-sub)] transition-colors hover:bg-[var(--h-chip)] hover:text-[var(--h-text)]"
            aria-label="Закрыть"
          >
            <X size={18} />
          </button>
        </div>
        <div className="space-y-4 p-4">{children}</div>
      </div>
    </div>
  );
  const root = overlayRoot();
  return root ? createPortal(overlay, root) : overlay;
}
