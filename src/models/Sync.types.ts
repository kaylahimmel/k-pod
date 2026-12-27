import { AppSettings } from './AppSettings.types';
import { ListeningHistory } from './ListeningHistory.types';
import { Podcast } from './Podcast.types';
import { QueueItem } from './Queue.types';

/**
 * The kinds of data that sync to the cloud. Each one is saved as a single
 * "document", and the newest copy of a document wins (played and positions
 * merge instead; see CloudSyncService). Must match
 * SYNC_CATEGORIES in backend/lambda/sync/handler.ts
 */
export type SyncCategory =
  | 'subscriptions'
  | 'queue'
  | 'history'
  | 'played'
  | 'positions'
  | 'settings';

/** One saved document, as the sync API sends and receives it. */
export interface SyncDocument {
  data: unknown;
  updatedAt: number; // Milliseconds since 1970, from the phone that made the change
}

export type SyncDocuments = Partial<Record<SyncCategory, SyncDocument>>;

/**
 * A subscription without its episode list. Episodes come from the podcast's
 * RSS feed on each phone, so syncing them would only waste space (one show
 * can have thousands). `lastUpdated` is left out too: it changes on every
 * feed refresh, which would make every refresh look like an edit to sync
 */
export type SyncedSubscription = Omit<Podcast, 'episodes' | 'lastUpdated'>;

export interface SyncedQueue {
  items: QueueItem[];
  currentIndex: number;
}

/** podcast id → ids of its episodes that have been played */
export type SyncedPlayed = Record<string, string[]>;

/** One episode's saved place, and when it was saved. */
export interface SavedPosition {
  seconds: number; // 0 means "start from the beginning" (finished or removed)
  savedAt: number; // Milliseconds since 1970; the newest save wins
}

/** episode id → where the person stopped listening */
export type SyncedPositions = Record<string, SavedPosition>;

/**
 * Settings that follow the person between phones. Notifications are left
 * out because each phone has its own notification permission
 */
export type SyncedSettings = Omit<AppSettings, 'newEpisodeNotifications'>;

export interface SyncPayloads {
  subscriptions: SyncedSubscription[];
  queue: SyncedQueue;
  history: ListeningHistory[];
  played: SyncedPlayed;
  positions: SyncedPositions;
  settings: SyncedSettings;
}

/** What this phone remembers about one category's last successful sync. */
export interface SyncCategoryState {
  syncedAt: number; // updatedAt of the copy this phone and the cloud last agreed on (0 = never)
  syncedHash: string; // Fingerprint of that copy, to spot local changes since
  localChangedAt: number | null; // When this phone first changed it since then, if it has
}

export interface PlaybackPositionStore {
  positions: SyncedPositions;
  hasHydrated: boolean; // False until persist has read storage
  setPosition: (episodeId: string, seconds: number) => void;
  clearPosition: (episodeId: string) => void;
  mergePositions: (positions: SyncedPositions) => void; // Newest save per episode wins
}

export interface SyncStore {
  userId: string | null; // Whose data this phone last synced
  categories: Record<SyncCategory, SyncCategoryState>;
  lastSyncedAt: string | null; // ISO 8601, for the Settings screen
  setUserId: (userId: string | null) => void;
  setCategoryState: (category: SyncCategory, state: SyncCategoryState) => void;
  markLocalChange: (category: SyncCategory, at: number) => void;
  setLastSyncedAt: (iso: string) => void;
  reset: () => void;
}
