import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { PlaybackPositionStore, SyncedPositions } from '../models';
import { PLAYBACK_POSITION_LIMIT, STORAGE_KEYS } from '../constants';
import { mergePositions, newestPositions } from '../utils/syncUtils';

/**
 * Where the person stopped in each episode, so playback can resume there.
 *
 * Positions used to be one AsyncStorage key per episode. They moved into one
 * persisted store so cloud sync can watch them like any other store (a store
 * change schedules an upload) and send them as one document. StorageService
 * still reads the old per-episode keys as a fallback (see
 * loadPlaybackPosition), so nobody loses their place in the update.
 *
 * Finishing or removing an episode saves 0 rather than deleting the entry.
 * A deleted entry would come back from another phone's older copy on the
 * next sync; a newer "0" wins over it instead
 */
export const playbackPositionStore = create<PlaybackPositionStore>()(
  persist(
    (set) => ({
      positions: {},
      hasHydrated: false,
      setPosition: (episodeId, seconds) =>
        set((state) => ({
          positions: newestPositions(
            {
              ...state.positions,
              [episodeId]: { seconds, savedAt: Date.now() },
            },
            PLAYBACK_POSITION_LIMIT,
          ),
        })),
      clearPosition: (episodeId) =>
        set((state) => ({
          positions: newestPositions(
            {
              ...state.positions,
              [episodeId]: { seconds: 0, savedAt: Date.now() },
            },
            PLAYBACK_POSITION_LIMIT,
          ),
        })),
      mergePositions: (incoming: SyncedPositions) =>
        set((state) => ({
          positions: newestPositions(
            mergePositions(state.positions, incoming),
            PLAYBACK_POSITION_LIMIT,
          ),
        })),
    }),
    {
      name: STORAGE_KEYS.PLAYBACK_POSITIONS,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ positions: state.positions }),
      // Flips even when reading storage fails, so a waiting load can't
      // hang. Deferred a tick: a storage error can be reported while
      // create() is still running, before playbackPositionStore exists
      onRehydrateStorage: () => () => {
        Promise.resolve().then(() =>
          playbackPositionStore.setState({ hasHydrated: true }),
        );
      },
    },
  ),
);

/**
 * Resolves once the store has read its saved positions. Loading a position
 * before that would see an empty store and start the episode from 0
 */
export function waitForPlaybackPositions(): Promise<void> {
  if (playbackPositionStore.getState().hasHydrated) return Promise.resolve();
  return new Promise((resolve) => {
    const unsubscribe = playbackPositionStore.subscribe((state) => {
      if (state.hasHydrated) {
        unsubscribe();
        resolve();
      }
    });
  });
}
