import { SyncCategory } from '../models';

/** Every kind of data that syncs, in the order a pull applies them. */
export const SYNC_CATEGORIES: SyncCategory[] = [
  'subscriptions', // First, so episodes exist before played flags land on them
  'played',
  'queue',
  'history',
  'settings',
];

/** Wait this long after the last change before saving to the cloud. */
export const SYNC_PUSH_DEBOUNCE_MS = 3_000;

/** Coming back to the app pulls again, at most this often. */
export const SYNC_PULL_MIN_INTERVAL_MS = 60_000;

/** Listening history keeps this many newest entries in the cloud. */
export const SYNC_HISTORY_LIMIT = 300;

/** Long descriptions are trimmed to this many characters before syncing. */
export const SYNC_DESCRIPTION_LIMIT = 1_000;
