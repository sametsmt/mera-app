import { useSyncExternalStore } from 'react';

import { getBlocksVersion, subscribeBlocksVersion } from '@/lib/moderation';

export function useBlocksVersion(): number {
  return useSyncExternalStore(subscribeBlocksVersion, getBlocksVersion, getBlocksVersion);
}
