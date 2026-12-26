import {
  applySyncedPlayed,
  applySyncedSubscriptions,
  fingerprint,
  mergeFirstSync,
  mergePlayed,
  mergePositions,
  newestPositions,
  toSyncedHistory,
  toSyncedPlayed,
  toSyncedQueue,
  toSyncedSettings,
  toSyncedSubscriptions,
} from '../syncUtils';
import { SYNC_DESCRIPTION_LIMIT, SYNC_HISTORY_LIMIT } from '../../constants';
import { AppSettings, SyncedSubscription } from '../../models';
import {
  makeEpisode,
  makeHistory,
  makePodcast,
} from '../../__mocks__/mockSync';

describe('toSyncedSubscriptions', () => {
  it('leaves out episodes and lastUpdated, and trims long descriptions', () => {
    const podcast = makePodcast('a', {
      episodes: [makeEpisode('1')],
      description: 'x'.repeat(SYNC_DESCRIPTION_LIMIT + 50),
    });
    const [synced] = toSyncedSubscriptions([podcast]);

    expect(synced).not.toHaveProperty('episodes');
    expect(synced).not.toHaveProperty('lastUpdated');
    expect(synced.description).toHaveLength(SYNC_DESCRIPTION_LIMIT);
  });

  it('does not change when only a feed refresh happened', () => {
    const before = makePodcast('a');
    const after = {
      ...before,
      lastUpdated: '2026-12-24T00:00:00.000Z',
      episodes: [makeEpisode('9')],
    };
    expect(toSyncedSubscriptions([after])).toEqual(
      toSyncedSubscriptions([before]),
    );
  });
});

describe('toSyncedQueue', () => {
  it('keeps episode notes for the player but drops the podcast episode list', () => {
    const item = {
      id: 'q1',
      episode: makeEpisode('1'),
      podcast: makePodcast('a', {
        episodes: [makeEpisode('1'), makeEpisode('2')],
      }),
      position: 0,
    };
    const synced = toSyncedQueue([item], 0);
    expect(synced.items[0].podcast.episodes).toEqual([]);
    expect(synced.items[0].episode.description).toBe('Notes for 1');
    expect(synced.currentIndex).toBe(0);
  });
});

describe('toSyncedHistory', () => {
  it('keeps the newest entries, newest first, without descriptions', () => {
    const history = Array.from({ length: SYNC_HISTORY_LIMIT + 5 }, (_, i) =>
      makeHistory(`e${i}`, new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString()),
    );
    const synced = toSyncedHistory(history);

    expect(synced).toHaveLength(SYNC_HISTORY_LIMIT);
    expect(synced[0].episode.id).toBe(`e${SYNC_HISTORY_LIMIT + 4}`);
    expect(synced[0].episode.description).toBe('');
    expect(synced[0].podcast.description).toBe('');
    expect(synced[0].podcast.episodes).toEqual([]);
  });
});

describe('played', () => {
  it('lists played episode ids per podcast', () => {
    const podcast = makePodcast('a', {
      episodes: [makeEpisode('1', { played: true }), makeEpisode('2')],
    });
    expect(toSyncedPlayed([podcast])).toEqual({ a: ['1'] });
  });

  it('keeps plays the cloud knows about for episodes no longer in the feed', () => {
    const podcast = makePodcast('a', {
      episodes: [makeEpisode('1', { played: true })],
    });
    expect(toSyncedPlayed([podcast], { a: ['old'] })).toEqual({
      a: ['1', 'old'],
    });
  });

  it('merges two copies by union', () => {
    expect(mergePlayed({ a: ['1'], b: ['2'] }, { a: ['3', '1'] })).toEqual({
      a: ['1', '3'],
      b: ['2'],
    });
  });

  it('marks synced plays on the phone, and reports no change when there is none', () => {
    const podcasts = [
      makePodcast('a', { episodes: [makeEpisode('1'), makeEpisode('2')] }),
    ];
    const updated = applySyncedPlayed(podcasts, { a: ['2'] });

    expect(updated?.[0].episodes.map((ep) => ep.played)).toEqual([false, true]);
    expect(applySyncedPlayed(updated!, { a: ['2'] })).toBeNull();
  });
});

describe('positions', () => {
  it('keeps the most recent save for each episode', () => {
    expect(
      mergePositions(
        { a: { seconds: 1, savedAt: 10 }, b: { seconds: 2, savedAt: 30 } },
        { a: { seconds: 9, savedAt: 20 }, b: { seconds: 8, savedAt: 5 } },
      ),
    ).toEqual({
      a: { seconds: 9, savedAt: 20 },
      b: { seconds: 2, savedAt: 30 },
    });
  });

  it('trims to the most recently saved episodes', () => {
    const trimmed = newestPositions(
      {
        old: { seconds: 1, savedAt: 1 },
        mid: { seconds: 2, savedAt: 2 },
        new: { seconds: 3, savedAt: 3 },
      },
      2,
    );
    expect(Object.keys(trimmed).sort()).toEqual(['mid', 'new']);
  });
});

describe('toSyncedSettings', () => {
  it('leaves out the per-phone notification switch', () => {
    const settings: AppSettings = {
      autoPlayNext: true,
      defaultSpeed: 1.5,
      downloadOnWiFi: true,
      skipForwardSeconds: 30,
      skipBackwardSeconds: 15,
      newEpisodeNotifications: true,
      mutedNotificationPodcastIds: ['a'],
      themePreference: 'dark',
    };
    const synced = toSyncedSettings(settings);
    expect(synced).not.toHaveProperty('newEpisodeNotifications');
    expect(synced.defaultSpeed).toBe(1.5);
  });
});

describe('mergeFirstSync', () => {
  const sub = (id: string, rssUrl: string): SyncedSubscription => {
    const {
      episodes: _episodes,
      lastUpdated: _lastUpdated,
      ...rest
    } = makePodcast(id, { rssUrl });
    return rest;
  };

  it('combines subscriptions, matching feeds regardless of capital letters', () => {
    const merged = mergeFirstSync(
      'subscriptions',
      [
        sub('local-a', 'https://A.com/feed'),
        sub('local-b', 'https://b.com/feed'),
      ],
      [sub('cloud-a', 'https://a.com/feed')],
    );
    expect(merged.map((s) => s.id)).toEqual(['cloud-a', 'local-b']);
  });

  it('combines history without duplicates', () => {
    const shared = makeHistory('e1', '2026-01-02T00:00:00.000Z');
    const merged = mergeFirstSync(
      'history',
      [shared, makeHistory('e2', '2026-01-03T00:00:00.000Z')],
      [shared],
    );
    expect(merged.map((h) => h.episode.id)).toEqual(['e2', 'e1']);
  });

  it("takes the cloud's queue unless it's empty", () => {
    const item = {
      id: 'q',
      episode: makeEpisode('1'),
      podcast: makePodcast('a'),
      position: 0,
    };
    const local = { items: [item], currentIndex: 0 };
    expect(mergeFirstSync('queue', local, { items: [], currentIndex: 0 })).toBe(
      local,
    );
    const remote = { items: [{ ...item, id: 'r' }], currentIndex: 0 };
    expect(mergeFirstSync('queue', local, remote)).toBe(remote);
  });
});

describe('applySyncedSubscriptions', () => {
  it('keeps existing podcasts with their episodes, adds new ones, drops removed ones', () => {
    const kept = makePodcast('kept', { episodes: [makeEpisode('1')] });
    const removed = makePodcast('removed');
    const newSub = toSyncedSubscriptions([makePodcast('new')])[0];

    const { podcasts, added } = applySyncedSubscriptions(
      [kept, removed],
      [...toSyncedSubscriptions([kept]), newSub],
    );

    expect(podcasts.map((p) => p.id)).toEqual(['kept', 'new']);
    expect(podcasts[0]).toBe(kept);
    expect(added.map((p) => p.id)).toEqual(['new']);
    expect(added[0].episodes).toEqual([]);
  });
});

describe('fingerprint', () => {
  it('is stable for the same text and different for different text', () => {
    expect(fingerprint('queue')).toBe(fingerprint('queue'));
    expect(fingerprint('queue')).not.toBe(fingerprint('queuf'));
  });
});
