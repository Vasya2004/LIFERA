export const WISHLIST_STATUSES = [
  { value: 'wanted', label: 'Хочу' },
  { value: 'purchased', label: 'Исполнено' },
  { value: 'archived', label: 'Архив' },
] as const;

export const WISHLIST_PRIORITIES = [
  { value: 1, label: 'Когда-нибудь' },
  { value: 2, label: 'Хочется' },
  { value: 3, label: 'Очень хочу' },
] as const;

export const WISHLIST_CATEGORIES = ['Вещи', 'Техника', 'Дом', 'Путешествия', 'Впечатления', 'Обучение'];

export function formatWishPrice(price: number | string | null, currency = 'RUB') {
  if (price == null || price === '') return null;
  return new Intl.NumberFormat('ru-RU', { style: 'currency', currency, maximumFractionDigits: 2 }).format(Number(price));
}

export function wishHost(url: string | null) {
  if (!url) return null;
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return null; }
}
