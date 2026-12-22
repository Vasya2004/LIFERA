"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { CloudOff } from "lucide-react";
import { useOffline } from "@/components/offline/OfflineProvider";

const READ_ONLY_PREFIXES = ["/goals", "/achievements", "/wealthera", "/archive", "/vaultera", "/wishlist", "/areas"];

export default function OfflineReadOnlyNotice() {
  const pathname = usePathname();
  const sync = useOffline();
  const [blocked, setBlocked] = useState(false);
  const readOnly = !sync.online && READ_ONLY_PREFIXES.some((prefix) => pathname.startsWith(prefix));

  useEffect(() => {
    if (!readOnly) return;
    const stopSubmit = (event: SubmitEvent) => {
      event.preventDefault();
      event.stopImmediatePropagation();
      setBlocked(true);
      window.setTimeout(() => setBlocked(false), 2800);
    };
    document.addEventListener("submit", stopSubmit, true);
    return () => document.removeEventListener("submit", stopSubmit, true);
  }, [readOnly]);

  if (!readOnly) return null;
  return (
    <div role="status" className="sticky top-2 z-40 mx-auto mb-3 flex w-[calc(100%-2rem)] max-w-3xl items-center gap-2 rounded-2xl border border-[var(--h-border)] bg-[color-mix(in_srgb,var(--h-raise)_92%,transparent)] px-3 py-2 text-xs shadow-lg backdrop-blur-xl">
      <CloudOff size={15} /><span>{blocked ? "Это изменение требует подключения к интернету." : "Офлайн: раздел открыт из кеша, редактирование временно недоступно."}</span>
    </div>
  );
}
