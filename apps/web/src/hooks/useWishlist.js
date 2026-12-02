'use client';

import { useArchiveList } from '@/hooks/useEntries';
import { clearCachedByPrefix } from '@/lib/archive-cache';
import { wishlistApi } from '@/lib/wishlist';

const CACHE = 'wishlist:items';

export function useWishlist() {
  return useArchiveList(CACHE, () => wishlistApi.list());
}

export function clearWishlistCache() {
  clearCachedByPrefix(CACHE);
}
