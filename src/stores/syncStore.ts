import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SyncCategory, SyncCategoryState, SyncStore } from '../models';
import { STORAGE_KEYS, SYNC_CATEGORIES } from '../constants';

const neverSynced = (): SyncCategoryState => ({
  syncedAt: 0,
  syncedHash: '',
  localChangedAt: null,
});

const initialCategories = (): Record<SyncCategory, SyncCategoryState> =>
  Object.fromEntries(
    SYNC_CATEGORIES.map((category) => [category, neverSynced()]),
  ) as Record<SyncCategory, SyncCategoryState>;

/**
 * Bookkeeping for cloud sync: whose data was synced and, per category, which
 * copy this phone and the cloud last agreed on. CloudSyncService reads it to
 * tell "I changed this offline" apart from "another phone changed this".
 * Persisted, so that survives the app being closed
 */
export const syncStore = create<SyncStore>()(
  persist(
    (set) => ({
      userId: null,
      categories: initialCategories(),
      lastSyncedAt: null,
      setUserId: (userId) => set({ userId }),
      setCategoryState: (category, state) =>
        set((current) => ({
          categories: { ...current.categories, [category]: state },
        })),
      // Keeps the *first* change time: that's when this phone's copy
      // started to differ from the cloud's
      markLocalChange: (category, at) =>
        set((current) => {
          const state = current.categories[category];
          if (state.localChangedAt !== null) return current;
          return {
            categories: {
              ...current.categories,
              [category]: { ...state, localChangedAt: at },
            },
          };
        }),
      setLastSyncedAt: (lastSyncedAt) => set({ lastSyncedAt }),
      reset: () =>
        set({
          userId: null,
          categories: initialCategories(),
          lastSyncedAt: null,
        }),
    }),
    {
      name: STORAGE_KEYS.SYNC,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        userId: state.userId,
        categories: state.categories,
        lastSyncedAt: state.lastSyncedAt,
      }),
      // Fill in any category added after this phone first saved the store
      merge: (persistedState, currentState) => {
        const persisted = persistedState as Partial<SyncStore> | undefined;
        return {
          ...currentState,
          ...persisted,
          categories: { ...initialCategories(), ...persisted?.categories },
        };
      },
    },
  ),
);
