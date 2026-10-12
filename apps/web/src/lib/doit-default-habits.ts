import { HABIT_COLORS } from "@/components/ui/ColorPicker";

// Взято из Notion-проекта "ПРОСТО СДЕЛАЙ" (база "Лист привычек").
// Используется как стартовый набор при первом заходе, когда привычек ещё нет.
export const DEFAULT_DAILY_HABITS = [
  { title: "Спать 8 часов", icon: "🛌", color: HABIT_COLORS[0] },
  { title: "Уход за телом", icon: "🧴", color: HABIT_COLORS[1] },
  { title: "Таблетки", icon: "💊", color: HABIT_COLORS[2] },
  { title: "Английский", icon: "📘", color: HABIT_COLORS[3] },
  { title: "Тренировки", icon: "🏋️", color: HABIT_COLORS[4] },
  { title: "2 л воды", icon: "💧", color: HABIT_COLORS[5] },
  { title: "Видео", icon: "🎥", color: HABIT_COLORS[6] },
  { title: "Чтение 30 стр", icon: "📖", color: HABIT_COLORS[0] },
  { title: "Дневник", icon: "📓", color: HABIT_COLORS[1] },
] as const;
