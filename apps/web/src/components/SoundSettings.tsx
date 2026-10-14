"use client";

import { Volume2, VolumeX } from "lucide-react";
import { useSoundEnabled } from "@/hooks/useSoundEnabled";
import { playComplete } from "@/lib/sound";
import { BUTTON, BUTTON_SIZE, CARD } from "@/components/ui/styles";

/** Звуки интерфейса: сейчас сигнал при выполнении привычки. */
export default function SoundSettings() {
  const [enabled, setEnabled] = useSoundEnabled();

  return (
    <section className={`${CARD} h-rise p-5`}>
      <h2 className="mb-1 flex items-center gap-2.5 text-[13px] font-medium">
        <span className="h-tile">{enabled ? <Volume2 size={17} strokeWidth={1.8} /> : <VolumeX size={17} strokeWidth={1.8} />}</span>
        Звуки
      </h2>
      <p className="h-sub mb-4 text-sm">Тихий сигнал, когда вы отмечаете привычку выполненной. Выбор хранится на этом устройстве.</p>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          onClick={() => setEnabled(!enabled)}
          className={`h-chip gap-1.5 py-1.5 pl-1.5 pr-4 text-sm font-medium ${enabled ? "text-[var(--h-ok)]" : "text-[var(--h-sub)]"}`}
        >
          <span className="h-4 w-4 rounded-full" style={{ background: enabled ? "var(--h-ok)" : "var(--h-dim)" }} />
          {enabled ? "Звуки включены" : "Звуки выключены"}
        </button>
        <button type="button" onClick={playComplete} disabled={!enabled} className={`${BUTTON.secondary} ${BUTTON_SIZE.sm}`}>
          Послушать
        </button>
      </div>
    </section>
  );
}
