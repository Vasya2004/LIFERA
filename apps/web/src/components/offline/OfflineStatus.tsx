"use client";

import { useState } from "react";
import { AlertTriangle, Check, CloudOff, RefreshCw } from "lucide-react";
import Modal from "@/components/ui/Modal";
import { BUTTON, BUTTON_SIZE } from "@/components/ui/styles";
import { useOffline } from "@/components/offline/OfflineProvider";

export default function OfflineStatus() {
  const sync = useOffline();
  const [open, setOpen] = useState(false);
  const visible = !sync.online || sync.pending > 0 || sync.blocked > 0 || sync.phase === "syncing" || sync.phase === "error";
  if (!visible) return null;

  const label = !sync.online
    ? sync.pending > 0 ? `Офлайн · сохранено ${sync.pending}` : "Офлайн"
    : sync.phase === "syncing" ? "Синхронизация…"
      : sync.blocked > 0 ? `Нужна проверка · ${sync.blocked}`
        : `Ожидает отправки: ${sync.pending}`;
  const Icon = !sync.online ? CloudOff : sync.blocked > 0 || sync.phase === "error" ? AlertTriangle : RefreshCw;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed left-1/2 top-[calc(0.45rem+env(safe-area-inset-top))] z-[70] flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-[var(--h-border)] bg-[color-mix(in_srgb,var(--h-raise)_88%,transparent)] px-3 py-1.5 text-[11px] font-medium shadow-lg backdrop-blur-xl"
        aria-label={`${label}. Открыть состояние синхронизации`}
      >
        <Icon size={13} className={sync.phase === "syncing" ? "animate-spin" : ""} />
        {label}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Синхронизация">
        <div className="space-y-3 text-sm">
          <div className="flex items-start gap-3 rounded-2xl border border-[var(--h-border)] bg-[var(--h-chip)] p-3">
            {sync.online ? <Check size={18} className="mt-0.5 text-[var(--h-ok)]" /> : <CloudOff size={18} className="mt-0.5" />}
            <div><p className="font-medium">{sync.online ? "Интернет доступен" : "Работа без интернета"}</p><p className="h-sub mt-0.5 text-xs">Изменения ежедневных разделов сохраняются на устройстве и отправятся автоматически.</p></div>
          </div>
          <dl className="grid grid-cols-2 gap-2">
            <div className="rounded-2xl bg-[var(--h-chip)] p-3"><dt className="h-sub text-xs">Ожидают</dt><dd className="mt-1 text-xl font-medium">{sync.pending}</dd></div>
            <div className="rounded-2xl bg-[var(--h-chip)] p-3"><dt className="h-sub text-xs">Требуют внимания</dt><dd className="mt-1 text-xl font-medium">{sync.blocked}</dd></div>
          </dl>
          {sync.queue.length > 0 && (
            <ul className="max-h-48 space-y-1.5 overflow-y-auto" aria-label="Очередь изменений">
              {sync.queue.map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 rounded-xl border border-[var(--h-border)] px-3 py-2 text-xs">
                  <span className="min-w-0 truncate">{item.table} · {item.operation}</span>
                  <span className={item.status === "blocked" ? "text-[var(--h-danger)]" : "h-sub"}>
                    {item.status === "blocked" ? "требует входа" : item.attempts > 0 ? `попыток: ${item.attempts}` : "ожидает"}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {sync.error && <p className="rounded-2xl bg-red-500/10 p-3 text-[var(--h-danger)]">{sync.error}</p>}
          <button type="button" disabled={!sync.online || sync.phase === "syncing"} onClick={() => void sync.retry()} className={`${BUTTON.primary} ${BUTTON_SIZE.sm} w-full justify-center`}>
            <RefreshCw size={15} /> Повторить сейчас
          </button>
        </div>
      </Modal>
    </>
  );
}
