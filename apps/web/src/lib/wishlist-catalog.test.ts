import { expect, test } from 'vitest';
import { formatWishPrice, wishHost } from './wishlist-catalog';

test('форматирует цену и домен желания', () => {
  expect(formatWishPrice(12500, 'RUB')).toContain('12 500');
  expect(wishHost('https://www.example.com/item')).toBe('example.com');
  expect(wishHost('не ссылка')).toBeNull();
});
