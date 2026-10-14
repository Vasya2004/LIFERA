// Звуки интерфейса: короткие сигналы, которые синтезируются в браузере (без звуковых файлов).
// Играют только в ответ на действие пользователя, громкость умеренная, включаются и выключаются в настройках.

export const SOUND_KEY = "lifera.sound";
export const SOUND_EVENT = "lifera:sound";

/** Нота: частота в герцах, когда начать (сек) и сколько звучать (сек). */
export type Note = { freq: number; at: number; length: number };

/** Привычка выполнена: две восходящие ноты, мягкий «динь-динь». */
export const COMPLETE_NOTES: readonly Note[] = [
  { freq: 659.25, at: 0, length: 0.22 }, // ми
  { freq: 880, at: 0.09, length: 0.42 }, // ля
];

/** Выполнены все привычки дня: короткое арпеджио. */
export const PERFECT_NOTES: readonly Note[] = [
  { freq: 523.25, at: 0, length: 0.25 }, // до
  { freq: 659.25, at: 0.1, length: 0.25 }, // ми
  { freq: 783.99, at: 0.2, length: 0.3 }, // соль
  { freq: 1046.5, at: 0.32, length: 0.7 }, // до следующей октавы
];

/** Отметка снята: одна низкая нота. */
export const UNDO_NOTES: readonly Note[] = [{ freq: 392, at: 0, length: 0.16 }];

/** Общая громкость и плавность: тихо, без щелчков в начале и конце ноты. */
export const MASTER_GAIN = 0.12;
export const ATTACK = 0.008;

export function parseSoundSetting(value: unknown): boolean {
  return value !== "off";
}

export function readSoundEnabled(): boolean {
  try {
    return parseSoundSetting(window.localStorage.getItem(SOUND_KEY));
  } catch {
    return true;
  }
}

type AudioContextCtor = typeof AudioContext;
let context: AudioContext | null = null;

function getContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor: AudioContextCtor | undefined = window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioContextCtor }).webkitAudioContext;
  if (!Ctor) return null;
  context ??= new Ctor();
  if (context.state === "suspended") void context.resume();
  return context;
}

function play(notes: readonly Note[]): void {
  if (!readSoundEnabled()) return;
  const ctx = getContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  for (const note of notes) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = note.freq;
    const start = now + note.at;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(MASTER_GAIN, start + ATTACK);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + note.length);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + note.length + 0.05);
  }
}

export const playComplete = () => play(COMPLETE_NOTES);
export const playPerfect = () => play(PERFECT_NOTES);
export const playUndo = () => play(UNDO_NOTES);
