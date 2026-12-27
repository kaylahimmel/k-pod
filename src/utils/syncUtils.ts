import {
  AppSettings,
  ListeningHistory,
  Podcast,
  QueueItem,
  SyncCategory,
  SyncedPlayed,
  SyncedPositions,
  SyncedQueue,
  SyncedSettings,
  SyncedSubscription,
  SyncPayloads,
} from '../models';
import { SYNC_DESCRIPTION_LIMIT, SYNC_HISTORY_LIMIT } from '../constants';
import { withoutEpisodes } from './podcastUtils';

/**
 * Pure helpers for cloud sync: turning store data into the documents that
 * get uploaded ("serializing"), and combining two copies ("merging").
 * No network or store access here, so all of it is easy to unit test.
 */

const trim = (text: string) =>
  text.length > SYNC_DESCRIPTION_LIMIT
    ? text.slice(0, SYNC_DESCRIPTION_LIMIT)
    : text;

const feedKey = (rssUrl: string) => rssUrl.toLowerCase();

export function toSyncedSubscriptions(
  podcasts: Podcast[],
): SyncedSubscription[] {
  return podcasts.map((podcast) => ({
    id: podcast.id,
    title: podcast.title,
    author: podcast.author,
    rssUrl: podcast.rssUrl,
    artworkUrl: podcast.artworkUrl,
    description: trim(podcast.description),
    subscribeDate: podcast.subscribeDate,
  }));
}

export function toSyncedQueue(
  queue: QueueItem[],
  currentIndex: number,
): SyncedQueue {
  return {
    // Episode descriptions stay: the full player shows them for queue items
    items: queue.map((item) => ({
      ...item,
      podcast: {
        ...withoutEpisodes(item.podcast),
        description: trim(item.podcast.description),
      },
    })),
    currentIndex,
  };
}

/**
 * The newest entries only, without descriptions: the history screens show
 * titles, artwork and dates, and a DynamoDB item tops out at 400 KB
 */
export function toSyncedHistory(
  history: ListeningHistory[],
): ListeningHistory[] {
  return [...history]
    .sort((a, b) => b.completedAt.localeCompare(a.completedAt))
    .slice(0, SYNC_HISTORY_LIMIT)
    .map((entry) => ({
      ...entry,
      podcast: { ...withoutEpisodes(entry.podcast), description: '' },
      episode: { ...entry.episode, description: '' },
    }));
}

/**
 * Played episode ids per podcast. `known` holds what the cloud already had:
 * it's merged in because a phone only knows the episodes still in each feed,
 * and an old episode that dropped out of the feed is still played
 */
export function toSyncedPlayed(
  podcasts: Podcast[],
  known: SyncedPlayed = {},
): SyncedPlayed {
  const local: SyncedPlayed = {};
  for (const podcast of podcasts) {
    const ids = podcast.episodes.filter((ep) => ep.played).map((ep) => ep.id);
    if (ids.length > 0) local[podcast.id] = ids;
  }
  return mergePlayed(local, known);
}

export function toSyncedSettings(settings: AppSettings): SyncedSettings {
  // Spelled out rather than "everything but notifications", so a new setting
  // doesn't start syncing without someone deciding it should
  return {
    autoPlayNext: settings.autoPlayNext,
    defaultSpeed: settings.defaultSpeed,
    downloadOnWiFi: settings.downloadOnWiFi,
    skipForwardSeconds: settings.skipForwardSeconds,
    skipBackwardSeconds: settings.skipBackwardSeconds,
    mutedNotificationPodcastIds: settings.mutedNotificationPodcastIds,
    themePreference: settings.themePreference,
  };
}

/** Played is "once played, always played", so two copies combine by union. */
export function mergePlayed(a: SyncedPlayed, b: SyncedPlayed): SyncedPlayed {
  const merged: SyncedPlayed = {};
  for (const podcastId of [...Object.keys(a), ...Object.keys(b)]) {
    if (merged[podcastId]) continue;
    const ids = new Set([...(a[podcastId] ?? []), ...(b[podcastId] ?? [])]);
    merged[podcastId] = [...ids].sort();
  }
  return merged;
}

/**
 * Combines two sets of playback positions: for each episode, the most
 * recent save wins, whichever phone it came from
 */
export function mergePositions(
  a: SyncedPositions,
  b: SyncedPositions,
): SyncedPositions {
  const merged: SyncedPositions = { ...a };
  for (const [episodeId, saved] of Object.entries(b)) {
    const current = merged[episodeId];
    if (!current || saved.savedAt > current.savedAt) merged[episodeId] = saved;
  }
  return merged;
}

/** Keeps only the `limit` most recently saved positions. */
export function newestPositions(
  positions: SyncedPositions,
  limit: number,
): SyncedPositions {
  const entries = Object.entries(positions);
  if (entries.length <= limit) return positions;
  return Object.fromEntries(
    entries.sort(([, a], [, b]) => b.savedAt - a.savedAt).slice(0, limit),
  );
}

/**
 * Combines this phone's data with the cloud's the first time an account
 * syncs on a phone, so nothing either side had is lost:
 * - subscriptions and history: everything from both, no duplicates
 * - played: union; positions: newest save per episode
 * - queue and settings: the cloud's copy when there is one (an order can't
 *   be sensibly combined, and settings are one person's choices either way)
 */
export function mergeFirstSync<C extends SyncCategory>(
  category: C,
  local: SyncPayloads[C],
  remote: SyncPayloads[C],
): SyncPayloads[C] {
  switch (category) {
    case 'subscriptions': {
      const remoteSubs = remote as SyncedSubscription[];
      const seen = new Set(remoteSubs.map((sub) => feedKey(sub.rssUrl)));
      const extras = (local as SyncedSubscription[]).filter(
        (sub) => !seen.has(feedKey(sub.rssUrl)),
      );
      return [...remoteSubs, ...extras] as SyncPayloads[C];
    }
    case 'history': {
      const key = (entry: ListeningHistory) =>
        `${entry.episode.id}|${entry.completedAt}`;
      const byKey = new Map<string, ListeningHistory>();
      for (const entry of [
        ...(remote as ListeningHistory[]),
        ...(local as ListeningHistory[]),
      ]) {
        if (!byKey.has(key(entry))) byKey.set(key(entry), entry);
      }
      return toSyncedHistory([...byKey.values()]) as SyncPayloads[C];
    }
    case 'played':
      return mergePlayed(
        local as SyncedPlayed,
        remote as SyncedPlayed,
      ) as SyncPayloads[C];
    case 'positions':
      return mergePositions(
        local as SyncedPositions,
        remote as SyncedPositions,
      ) as SyncPayloads[C];
    case 'queue':
      return (
        (remote as SyncedQueue).items.length > 0 ? remote : local
      ) as SyncPayloads[C];
    default:
      return remote;
  }
}

/**
 * Combines the phone's subscriptions with a synced list: keeps each podcast
 * the phone already has (with its episodes and id, which queue items and
 * history point at), adds new ones with no episodes yet, and drops ones the
 * synced list no longer has. Returns the new list and the podcasts that
 * still need their episodes fetched
 */
export function applySyncedSubscriptions(
  local: Podcast[],
  synced: SyncedSubscription[],
): { podcasts: Podcast[]; added: Podcast[] } {
  const localByFeed = new Map(
    local.map((podcast) => [feedKey(podcast.rssUrl), podcast]),
  );
  const added: Podcast[] = [];
  const podcasts = synced.map((sub) => {
    const existing = localByFeed.get(feedKey(sub.rssUrl));
    if (existing) return existing;
    const podcast: Podcast = {
      ...sub,
      episodes: [],
      lastUpdated: sub.subscribeDate,
    };
    added.push(podcast);
    return podcast;
  });
  return { podcasts, added };
}

/** Marks the synced played episodes as played. Returns null when nothing changes. */
export function applySyncedPlayed(
  local: Podcast[],
  played: SyncedPlayed,
): Podcast[] | null {
  let changed = false;
  const podcasts = local.map((podcast) => {
    const ids = played[podcast.id];
    if (!ids?.length) return podcast;
    const playedIds = new Set(ids);
    let podcastChanged = false;
    const episodes = podcast.episodes.map((episode) => {
      if (episode.played || !playedIds.has(episode.id)) return episode;
      podcastChanged = true;
      return { ...episode, played: true };
    });
    if (!podcastChanged) return podcast;
    changed = true;
    return { ...podcast, episodes };
  });
  return changed ? podcasts : null;
}

/**
 * A short fingerprint of a string (the 32-bit FNV-1a hash). Two different
 * documents giving the same fingerprint is about a one-in-four-billion
 * chance, which is plenty for "has this changed since the last sync?"
 * without keeping a second copy of every document on the phone
 */
export function fingerprint(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16);
}
