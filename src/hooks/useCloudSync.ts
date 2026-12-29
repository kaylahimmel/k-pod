import { useEffect } from 'react';
import { authStore } from '../stores/authStore';
import { CloudSyncService } from '../services/CloudSyncService';
import { restoreLastEpisode } from './usePlaybackController';

/**
 * Starts cloud sync whenever someone is signed in, and stops it on sign-out.
 * Mounted once, in RootNavigator. CloudSyncService does nothing when the
 * sync API isn't configured (see config/sync.ts)
 *
 * Sign-out empties the player (stopPlaybackForSignOut), and the launch-time
 * restore has already run by then. So once the first download finishes,
 * the queue's current episode goes back in the mini player, paused at its
 * synced position. It runs after a failed download too, using what's on
 * the phone, and does nothing if something is already in the player
 */
export const useCloudSync = (): void => {
  const userId = authStore((state) => state.user?.id ?? null);

  useEffect(() => {
    if (!userId) return;
    CloudSyncService.start(userId);
    // start() has just begun the download; syncNow() joins that same one
    CloudSyncService.syncNow()
      .catch(() => undefined)
      .then(() => restoreLastEpisode())
      .catch((error) => console.warn('[CloudSync] Restore failed:', error));
    return () => CloudSyncService.stop();
  }, [userId]);
};
