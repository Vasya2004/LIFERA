// Медали достижений: металл и эмблема. Хранятся в achievements.medal и achievements.emblem (оба необязательные).
// Если поле пустое (старые записи, достижения от ИИ), подбираем значение сами: металл — золото, эмблема — по сфере.

export type MedalTier = "bronze" | "silver" | "gold" | "platinum" | "ruby";

export type TierStyle = {
  key: MedalTier;
  label: string;
  /** Светлый блик, основной тон, тень, глубокая тень металла. */
  light: string;
  mid: string;
  dark: string;
  deep: string;
  /** Две полосы ленты и цвет свечения за медалью. */
  ribbon: [string, string];
  glow: string;
};

export const TIERS: readonly TierStyle[] = [
  { key: "bronze", label: "Бронза", light: "#ffd9b3", mid: "#d98b4c", dark: "#9a521f", deep: "#4f2509", ribbon: ["#2f8f6b", "#16553d"], glow: "#e08a4a" },
  { key: "silver", label: "Серебро", light: "#ffffff", mid: "#d3d9e2", dark: "#8b93a2", deep: "#434a58", ribbon: ["#3f7de0", "#1b3f8c"], glow: "#aebbd0" },
  { key: "gold", label: "Золото", light: "#fff3bd", mid: "#f6c744", dark: "#c48a10", deep: "#6f4504", ribbon: ["#e0364f", "#8f1328"], glow: "#f5b52a" },
  { key: "platinum", label: "Платина", light: "#f2fcff", mid: "#b6e2f1", dark: "#6aa3bf", deep: "#2b5973", ribbon: ["#8b5cf0", "#4a24a8"], glow: "#8fd3ee" },
  { key: "ruby", label: "Рубин", light: "#ffd3da", mid: "#ee4d6b", dark: "#a8132f", deep: "#55051a", ribbon: ["#26324d", "#0f1526"], glow: "#ff6b86" },
];

export const DEFAULT_TIER: MedalTier = "gold";

/** Форма награды: медаль, кубок, щит, звезда, корона, кристалл. */
export type AwardShape = "medal" | "cup" | "shield" | "star" | "crown" | "gem";

export const AWARDS: readonly { key: AwardShape; label: string }[] = [
  { key: "medal", label: "Медаль" },
  { key: "cup", label: "Кубок" },
  { key: "shield", label: "Щит" },
  { key: "star", label: "Звезда" },
  { key: "crown", label: "Корона" },
  { key: "gem", label: "Кристалл" },
];

export const DEFAULT_AWARD: AwardShape = "medal";

export function awardShape(value: unknown): AwardShape {
  return AWARDS.some((a) => a.key === value) ? (value as AwardShape) : DEFAULT_AWARD;
}

export type EmblemKey = "trophy" | "star" | "flame" | "heart" | "rocket" | "crown" | "mountain" | "book" | "dumbbell" | "wallet" | "target" | "bolt";

export const EMBLEMS: readonly { key: EmblemKey; label: string }[] = [
  { key: "trophy", label: "Кубок" },
  { key: "star", label: "Звезда" },
  { key: "flame", label: "Огонь" },
  { key: "heart", label: "Сердце" },
  { key: "rocket", label: "Ракета" },
  { key: "crown", label: "Корона" },
  { key: "mountain", label: "Вершина" },
  { key: "book", label: "Знания" },
  { key: "dumbbell", label: "Сила" },
  { key: "wallet", label: "Капитал" },
  { key: "target", label: "Цель" },
  { key: "bolt", label: "Молния" },
];

const AREA_EMBLEM: Record<string, EmblemKey> = {
  health: "heart",
  capital: "wallet",
  skills: "target",
  knowledge: "book",
  other: "trophy",
};

export function isTier(value: unknown): value is MedalTier {
  return TIERS.some((t) => t.key === value);
}

export function isEmblem(value: unknown): value is EmblemKey {
  return EMBLEMS.some((e) => e.key === value);
}

export function tierStyle(value: unknown): TierStyle {
  return TIERS.find((t) => t.key === value) ?? TIERS.find((t) => t.key === DEFAULT_TIER)!;
}

/** Эмблема достижения: выбранная вручную или по сфере. */
export function resolveEmblem(emblem: unknown, area: string): EmblemKey {
  if (isEmblem(emblem)) return emblem;
  return AREA_EMBLEM[area] ?? "trophy";
}

/** Сколько медалей каждого металла, от высшего к низшему; пустые не возвращаются. */
export function tierCounts(items: readonly { medal?: string | null }[]): { tier: TierStyle; count: number }[] {
  return [...TIERS]
    .reverse()
    .map((tier) => ({ tier, count: items.filter((i) => tierStyle(i.medal).key === tier.key).length }))
    .filter((row) => row.count > 0);
}
