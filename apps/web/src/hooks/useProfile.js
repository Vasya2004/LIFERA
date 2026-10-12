'use client';

import { profileApi } from '@/lib/profile';
import { useArchiveList } from '@/hooks/useEntries';

export function useProfile() {
  return useArchiveList('profile:me', () => profileApi.get());
}
