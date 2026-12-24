import { useEffect } from 'react';
import { authStore } from '../stores/authStore';
import { CloudSyncService } from '../services/CloudSyncService';

/**
 * Starts cloud sync whenever someone is signed in, and stops it on sign-out.
 * Mounted once, in RootNavigator. CloudSyncService does nothing when the
 * sync API isn't configured (see config/sync.ts)
 */
export const useCloudSync = (): void => {
  const userId = authStore((state) => state.user?.id ?? null);

  useEffect(() => {
    if (!userId) return;
    CloudSyncService.start(userId);
    return () => CloudSyncService.stop();
  }, [userId]);
};
