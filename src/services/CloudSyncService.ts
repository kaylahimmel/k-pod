import { AppState, AppStateStatus } from 'react-native';
import { CLOUD_SYNC_ENABLED } from '../config/sync';
import {
  SIGN_OUT_UPLOAD_TIMEOUT_MS,
  SYNC_CATEGORIES,
  SYNC_POSITIONS_MIN_INTERVAL_MS,
  SYNC_PULL_MIN_INTERVAL_MS,
  SYNC_PUSH_DEBOUNCE_MS,
} from '../constants';
import {
  SyncCategory,
  SyncDocument,
  SyncDocuments,
  SyncedPlayed,
  SyncedPositions,
  SyncPayloads,
} from '../models';
import {
  historyStore,
  playbackPositionStore,
  podcastStore,
  queueStore,
  settingsStore,
  syncStore,
} from '../stores';
import {
  applySyncedPlayed,
  applySyncedSubscriptions,
  fingerprint,
  mergeFirstSync,
  mergePlayed,
  mergePositions,
  toSyncedHistory,
  toSyncedPlayed,
  toSyncedQueue,
  toSyncedSettings,
  toSyncedSubscriptions,
} from '../utils/syncUtils';
import { AuthService } from './AuthService';
import { RefreshService } from './RefreshService';
import { SyncApi } from './SyncApi';

/**
 * Keeps the signed-in person's podcasts, queue, history, played episodes,
 * playback positions and settings in step with the cloud.
 *
 * How it works, in plain words:
 * - The phone's zustand stores stay the source the app reads from, so
 *   everything still works offline. This service copies to and from the cloud
 *   in the background.
 * - Each kind of data is one "document". When a store changes, the service
 *   waits a few seconds (so dragging through the queue is one upload, not
 *   ten), then uploads any document whose contents changed.
 * - On sign-in, and when the app comes back to the foreground, it downloads
 *   every document and decides, per document, who has the newer copy.
 * - The newest copy wins. "Newer" is judged against the copy this phone and
 *   the cloud last agreed on (kept in syncStore), so an edit made offline
 *   still uploads once the phone is back online. Played episodes and playback
 *   positions are the exception: they're combined instead (see
 *   isMergedCategory).
 *
 * Known limits (fine for launch, see TO-DO.md):
 * - Two phones editing the same document between syncs: the later edit wins
 *   and the other phone's edit to that document is lost.
 * - Timestamps come from the phones' clocks; the server rejects any more than
 *   five minutes ahead of its own.
 */

let currentUserId: string | null = null;
let pulled = false; // No uploads until the first download: see start()
let pullInFlight: Promise<void> | null = null;
let lastPullAt = 0;
let lastPositionsPushAt = 0;
let pushTimer: ReturnType<typeof setTimeout> | null = null;
let applyingRemote = false;
let knownPlayed: SyncedPlayed = {};
let unsubscribers: (() => void)[] = [];

/** The phone's current copy of one document, ready to upload. */
function serialize<C extends SyncCategory>(category: C): SyncPayloads[C] {
  const payloads: { [K in SyncCategory]: () => SyncPayloads[K] } = {
    subscriptions: () =>
      toSyncedSubscriptions(podcastStore.getState().podcasts),
    queue: () => {
      const { queue, currentIndex } = queueStore.getState();
      return toSyncedQueue(queue, currentIndex);
    },
    history: () => toSyncedHistory(historyStore.getState().history),
    played: () => toSyncedPlayed(podcastStore.getState().podcasts, knownPlayed),
    positions: () => playbackPositionStore.getState().positions,
    settings: () => toSyncedSettings(settingsStore.getState().settings),
  };
  return payloads[category]();
}

const hashOf = (category: SyncCategory) =>
  fingerprint(JSON.stringify(serialize(category)));

/** Replaces the phone's copy of one document with a downloaded one. */
async function apply<C extends SyncCategory>(
  category: C,
  data: SyncPayloads[C],
): Promise<void> {
  // Store updates below would otherwise schedule an upload of what was
  // just downloaded
  applyingRemote = true;
  try {
    switch (category) {
      case 'subscriptions': {
        const { podcasts, added } = applySyncedSubscriptions(
          podcastStore.getState().podcasts,
          data as SyncPayloads['subscriptions'],
        );
        podcastStore.getState().setPodcasts(podcasts);
        // New-to-this-phone podcasts arrive without episodes. Fetch them in
        // the background, then put the played flags on them
        if (added.length > 0) {
          Promise.all(
            added.map((podcast) => RefreshService.refreshPodcast(podcast)),
          )
            .then(() => applyPlayedFlags(knownPlayed))
            .catch((error) =>
              console.warn('[CloudSync] Episode fetch failed:', error),
            );
        }
        break;
      }
      case 'played': {
        knownPlayed = mergePlayed(knownPlayed, data as SyncedPlayed);
        applyPlayedFlags(knownPlayed);
        break;
      }
      case 'positions':
        playbackPositionStore
          .getState()
          .mergePositions(data as SyncedPositions);
        break;
      case 'queue': {
        const { items, currentIndex } = data as SyncPayloads['queue'];
        queueStore.getState().setQueue(items);
        queueStore
          .getState()
          .setCurrentIndex(
            Math.min(currentIndex, Math.max(0, items.length - 1)),
          );
        break;
      }
      case 'history':
        historyStore.getState().setHistory(data as SyncPayloads['history']);
        break;
      case 'settings':
        settingsStore
          .getState()
          .updateSettings(data as SyncPayloads['settings']);
        break;
    }
  } finally {
    applyingRemote = false;
  }
}

function applyPlayedFlags(played: SyncedPlayed) {
  const updated = applySyncedPlayed(podcastStore.getState().podcasts, played);
  if (updated) {
    applyingRemote = true;
    podcastStore.getState().setPodcasts(updated);
    applyingRemote = false;
  }
}

/**
 * Played episodes and playback positions combine instead of "newest copy
 * wins": a play is never undone, and each position carries its own save
 * time, so nothing either phone did needs to be thrown away
 */
const isMergedCategory = (category: SyncCategory) =>
  category === 'played' || category === 'positions';

async function mergeRemote(category: SyncCategory, data: unknown) {
  if (category === 'played') {
    knownPlayed = mergePlayed(knownPlayed, data as SyncedPlayed);
    applyPlayedFlags(knownPlayed);
  } else {
    await apply(
      'positions',
      mergePositions(serialize('positions'), data as SyncedPositions),
    );
  }
}

/**
 * Records that this phone and the cloud now agree on a document. After an
 * upload, pass the fingerprint of what was sent: the store may have changed
 * while the request was out (positions save every 10 seconds during
 * playback), and recording the store's current copy would mark that newer
 * change as uploaded when it never was
 */
function markSynced(
  category: SyncCategory,
  updatedAt: number,
  syncedHash: string = hashOf(category),
) {
  syncStore.getState().setCategoryState(category, {
    syncedAt: updatedAt,
    syncedHash,
    localChangedAt: null,
  });
}

/** Uploads the phone's copy of a document, handling "someone was newer". */
async function push(token: string, category: SyncCategory): Promise<void> {
  const state = syncStore.getState().categories[category];
  const data = serialize(category);
  if (category === 'positions') lastPositionsPushAt = Date.now();
  // Always newer than the copy we last agreed on, even if this phone's
  // clock is behind the phone that saved it
  const updatedAt = Math.max(Date.now(), state.syncedAt + 1);
  const result = await SyncApi.putDocument(token, category, {
    data,
    updatedAt,
  });
  if (!result.success) {
    console.warn(`[CloudSync] Upload of ${category} failed:`, result.error);
    return; // Still marked as changed, so the next sync retries
  }
  if (result.data.status === 'saved') {
    markSynced(category, updatedAt, fingerprint(JSON.stringify(data)));
    if (category === 'played') knownPlayed = data as SyncedPlayed;
    return;
  }
  // Another phone saved a newer copy first
  const newer = result.data.document;
  if (!newer) return;
  if (isMergedCategory(category)) {
    // Combine and try once more, rather than drop this phone's changes
    await mergeRemote(category, newer.data);
    syncStore
      .getState()
      .setCategoryState(category, { ...state, syncedAt: newer.updatedAt });
    await push(token, category);
    return;
  }
  await apply(category, newer.data as SyncPayloads[typeof category]);
  markSynced(category, newer.updatedAt);
}

/**
 * Decides, for one document, whether to download, upload, or do nothing.
 * `firstSync` is true the first time this account syncs on this phone
 */
async function reconcile(
  token: string,
  category: SyncCategory,
  remote: SyncDocument | undefined,
  firstSync: boolean,
): Promise<void> {
  if (firstSync) {
    // Keep what both sides have, then upload the combined copy if it differs
    if (remote) {
      const merged = mergeFirstSync(
        category,
        serialize(category),
        remote.data as SyncPayloads[typeof category],
      );
      await apply(category, merged);
      markSynced(category, remote.updatedAt);
      if (hashOf(category) !== fingerprint(JSON.stringify(remote.data))) {
        await push(token, category);
      }
    } else {
      await push(token, category);
    }
    return;
  }

  const state = syncStore.getState().categories[category];
  const localChanged = hashOf(category) !== state.syncedHash;
  const remoteChanged =
    remote !== undefined && remote.updatedAt > state.syncedAt;

  if (remoteChanged && localChanged) {
    if (isMergedCategory(category)) {
      await mergeRemote(category, remote.data);
      await push(token, category);
      return;
    }
    // Both changed since they last agreed: the later change wins
    const localChangedAt = state.localChangedAt ?? Date.now();
    if (localChangedAt > remote.updatedAt) {
      await push(token, category);
    } else {
      await apply(category, remote.data as SyncPayloads[typeof category]);
      markSynced(category, remote.updatedAt);
    }
  } else if (remoteChanged) {
    await apply(category, remote.data as SyncPayloads[typeof category]);
    markSynced(category, remote.updatedAt);
  } else if (localChanged || remote === undefined) {
    await push(token, category);
  }
}

/**
 * Clears the phone's podcasts, queue, history and settings. Only used when a
 * different person signs in on a phone that synced someone else before:
 * that data isn't the new person's to keep or upload, and the previous
 * person's copy is safe in the cloud
 */
function clearLocalData() {
  applyingRemote = true;
  try {
    podcastStore.getState().setPodcasts([]);
    queueStore.getState().clearQueue();
    historyStore.getState().clearHistory();
    settingsStore.getState().resetSettings();
    playbackPositionStore.setState({ positions: {} });
  } finally {
    applyingRemote = false;
  }
}

/** Downloads everything and reconciles each document. */
async function pull(): Promise<void> {
  if (pullInFlight) return pullInFlight;
  const userId = currentUserId;
  if (!userId) return;

  pullInFlight = (async () => {
    const token = await AuthService.getAccessToken();
    if (!token || userId !== currentUserId) return;
    const result = await SyncApi.getDocuments(token);
    if (!result.success) {
      console.warn('[CloudSync] Download failed:', result.error);
      return;
    }
    const documents: SyncDocuments = result.data;
    if (documents.played) {
      knownPlayed = mergePlayed(
        knownPlayed,
        documents.played.data as SyncedPlayed,
      );
    }

    const previousUserId = syncStore.getState().userId;
    if (previousUserId && previousUserId !== userId) {
      // Done before anything else, so a sync that fails halfway can't later
      // mix the previous person's data into this person's
      clearLocalData();
      syncStore.getState().reset();
    }
    // userId is only saved once every document has synced, so an
    // interrupted first sync simply runs again next time
    const firstSync = syncStore.getState().userId !== userId;
    for (const category of SYNC_CATEGORIES) {
      if (userId !== currentUserId) return; // Signed out mid-sync
      await reconcile(token, category, documents[category], firstSync);
    }
    syncStore.getState().setUserId(userId);
    syncStore.getState().setLastSyncedAt(new Date().toISOString());
    lastPullAt = Date.now();
    pulled = true;
  })().finally(() => {
    pullInFlight = null;
  });
  return pullInFlight;
}

/**
 * Uploads every document that changed on this phone since its last sync.
 * Positions wait out SYNC_POSITIONS_MIN_INTERVAL_MS unless `force` is set
 * (leaving the app), since they change every 10 seconds during playback
 */
async function flush(force = false): Promise<void> {
  pushTimer = null;
  if (!pulled || !currentUserId) return;
  let changed = SYNC_CATEGORIES.filter(
    (category) =>
      hashOf(category) !== syncStore.getState().categories[category].syncedHash,
  );
  const positionsWait =
    lastPositionsPushAt + SYNC_POSITIONS_MIN_INTERVAL_MS - Date.now();
  if (!force && changed.includes('positions') && positionsWait > 0) {
    changed = changed.filter((category) => category !== 'positions');
    // Come back for them once the wait is over
    if (!pushTimer) {
      pushTimer = setTimeout(() => {
        flush().catch((error) =>
          console.warn('[CloudSync] Upload failed:', error),
        );
      }, positionsWait);
    }
  }
  if (changed.length === 0) return;
  const now = Date.now();
  changed.forEach((category) =>
    syncStore.getState().markLocalChange(category, now),
  );

  const token = await AuthService.getAccessToken();
  if (!token) return; // Offline or signed out; the next pull catches up
  for (const category of changed) {
    await push(token, category);
  }
  syncStore.getState().setLastSyncedAt(new Date().toISOString());
}

function schedulePush() {
  if (applyingRemote || !pulled) return;
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = setTimeout(() => {
    flush().catch((error) => console.warn('[CloudSync] Upload failed:', error));
  }, SYNC_PUSH_DEBOUNCE_MS);
}

let leavingFlush: Promise<void> | null = null;

/**
 * One upload per departure: iOS sends 'inactive' then 'background' a moment
 * apart. Waits a tick first, so the spot that playback saves on the same
 * app-state event is in the store before the changes are collected
 */
function leaveAppFlush(): void {
  if (leavingFlush) return;
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = null;
  leavingFlush = new Promise<void>((resolve) => setTimeout(resolve, 0))
    .then(() => flush(true))
    .catch((error) => console.warn('[CloudSync] Upload failed:', error))
    .finally(() => {
      leavingFlush = null;
    });
}

function handleAppStateChange(state: AppStateStatus) {
  if (
    state === 'active' &&
    Date.now() - lastPullAt >= SYNC_PULL_MIN_INTERVAL_MS
  ) {
    pull().catch((error) =>
      console.warn('[CloudSync] Download failed:', error),
    );
  } else if (state === 'inactive' || state === 'background') {
    // Leaving the app: upload now instead of waiting out the timer, since
    // the phone may suspend or kill the app before it fires. 'inactive' is
    // the last event iOS sends before a swipe-away from the app switcher.
    // Always, not only when an upload was waiting: playback saves its spot
    // on this same event, after the store's last change scheduled nothing
    leaveAppFlush();
  }
}

/**
 * Starts syncing for a signed-in person. Safe to call again with the same id.
 *
 * Uploads wait until the first download has finished. Otherwise a fresh
 * install, whose stores are empty, could upload "no podcasts" with a newer
 * timestamp than the cloud's real list and wipe it
 */
function start(userId: string): void {
  if (!CLOUD_SYNC_ENABLED || currentUserId === userId) return;
  stop();
  currentUserId = userId;
  unsubscribers = [
    podcastStore.subscribe(schedulePush),
    queueStore.subscribe(schedulePush),
    historyStore.subscribe(schedulePush),
    settingsStore.subscribe(schedulePush),
    playbackPositionStore.subscribe(schedulePush),
  ];
  const appStateSubscription = AppState.addEventListener(
    'change',
    handleAppStateChange,
  );
  unsubscribers.push(() => appStateSubscription.remove());
  pull().catch((error) => console.warn('[CloudSync] Download failed:', error));
}

/**
 * Uploads every change right away, before signing out. Positions wait up to a
 * minute between uploads during playback, so without this the last minute of
 * listening never reached the cloud: stop() throws the pending upload away.
 * Must run while the sign-in token still works. Gives up after
 * SIGN_OUT_UPLOAD_TIMEOUT_MS so a bad connection can't hold sign-out hostage;
 * the phone keeps its copy either way
 */
async function uploadBeforeSignOut(): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, SIGN_OUT_UPLOAD_TIMEOUT_MS);
  });
  try {
    await Promise.race([
      flush(true).catch((error) =>
        console.warn('[CloudSync] Upload before sign-out failed:', error),
      ),
      timeout,
    ]);
  } finally {
    clearTimeout(timer);
  }
}

/** Stops syncing (on sign-out). The phone keeps its data. */
function stop(): void {
  unsubscribers.forEach((unsubscribe) => unsubscribe());
  unsubscribers = [];
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = null;
  currentUserId = null;
  pulled = false;
  lastPullAt = 0;
  lastPositionsPushAt = 0;
  knownPlayed = {};
  leavingFlush = null;
}

/** Downloads now, for pull-to-refresh or a "Sync now" button. */
function syncNow(): Promise<void> {
  return pull();
}

export const CloudSyncService = {
  start,
  stop,
  syncNow,
  flush,
  uploadBeforeSignOut,
};
