import { SyncCategory } from '../models';

/** Every kind of data that syncs, in the order a pull applies them. */
export const SYNC_CATEGORIES: SyncCategory[] = [
  'subscriptions', // First, so episodes exist before played flags land on them
  'played',
  'positions',
  'queue',
  'history',
  'settings',
];

/** Wait this long after the last change before saving to the cloud. */
export const SYNC_PUSH_DEBOUNCE_MS = 3_000;

/** Coming back to the app pulls again, at most this often. */
export const SYNC_PULL_MIN_INTERVAL_MS = 60_000;

/**
 * Playback positions change every 10 seconds while something plays, so they
 * upload at most this often (and right away when the app goes to the
 * background), instead of every few seconds like the rest
 */
export const SYNC_POSITIONS_MIN_INTERVAL_MS = 60_000;

/**
 * Signing out uploads pending changes first, but waits at most this long, so
 * a slow or missing connection doesn't leave the Sign Out button hanging
 */
export const SIGN_OUT_UPLOAD_TIMEOUT_MS = 5_000;

/** The phone and the cloud keep the most recently saved positions, up to this many. */
export const PLAYBACK_POSITION_LIMIT = 500;

/** Listening history keeps this many newest entries in the cloud. */
export const SYNC_HISTORY_LIMIT = 300;

/** Long descriptions are trimmed to this many characters before syncing. */
export const SYNC_DESCRIPTION_LIMIT = 1_000;
