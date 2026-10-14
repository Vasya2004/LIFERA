"use client";

import { useCallback, useSyncExternalStore } from "react";
import { SOUND_EVENT, SOUND_KEY, readSoundEnabled } from "@/lib/sound";

function subscribe(onChange: () => void) {
  window.addEventListener(SOUND_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(SOUND_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** Включены ли звуки на этом устройстве. Хранится в браузере. */
export function useSoundEnabled(): [boolean, (value: boolean) => void] {
  const enabled = useSyncExternalStore(subscribe, readSoundEnabled, () => true);
  const set = useCallback((value: boolean) => {
    try {
      window.localStorage.setItem(SOUND_KEY, value ? "on" : "off");
    } catch {
      /* хранилище недоступно: выбор живёт до перезагрузки */
    }
    window.dispatchEvent(new Event(SOUND_EVENT));
  }, []);
  return [enabled, set];
}
