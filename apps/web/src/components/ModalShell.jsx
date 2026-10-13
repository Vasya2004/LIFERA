'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { overlayRoot } from '@/components/ui/Modal';

export default function ModalShell({ open, onClose, title, children }) {
  const content = (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-4 backdrop-blur-sm sm:items-center"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 40, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 40, scale: 0.97 }}
            transition={{ type: 'spring', damping: 28, stiffness: 300 }}
            className="max-h-[90vh] w-full max-w-md overflow-y-auto h-modal rounded-3xl"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={title}
          >
            <div className="flex items-center justify-between border-b border-[var(--h-border)] p-5">
              <h2 className="text-2xl font-semibold tracking-wide">{title}</h2>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg p-1.5 text-[var(--h-sub)] transition-colors hover:bg-[var(--h-chip)] hover:text-[var(--h-text)]"
                aria-label="Закрыть"
              >
                <X size={18} />
              </button>
            </div>
            <div className="space-y-4 p-5">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
  const root = overlayRoot();
  return root ? createPortal(content, root) : content;
}
