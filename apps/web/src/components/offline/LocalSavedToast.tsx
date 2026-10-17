"use client";

import { useEffect, useState } from "react";
import { Check } from "lucide-react";

export default function LocalSavedToast() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let timer: number | undefined;
    const saved = () => {
      window.clearTimeout(timer);
      setVisible(true);
      timer = window.setTimeout(() => setVisible(false), 1800);
    };
    window.addEventListener("lifera:local-saved", saved);
    return () => {
      window.removeEventListener("lifera:local-saved", saved);
      window.clearTimeout(timer);
    };
  }, []);

  if (!visible) return null;
  return (
    <div role="status" className="fixed bottom-[calc(6.7rem+env(safe-area-inset-bottom))] left-1/2 z-[80] flex -translate-x-1/2 items-center gap-2 rounded-full border border-[var(--h-border)] bg-[color-mix(in_srgb,var(--h-raise)_92%,transparent)] px-3.5 py-2 text-xs font-medium shadow-xl backdrop-blur-xl lg:bottom-6">
      <Check size={14} className="text-[var(--h-ok)]" /> Сохранено на устройстве
    </div>
  );
}
