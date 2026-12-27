import { Episode, ListeningHistory, Podcast } from '../models';

/** Small builders for cloud sync tests */
export const makeEpisode = (
  id: string,
  overrides: Partial<Episode> = {},
): Episode => ({
  id,
  podcastId: 'pod-1',
  title: `Episode ${id}`,
  description: `Notes for ${id}`,
  audioUrl: `https://example.com/${id}.mp3`,
  duration: 1800,
  publishDate: '2026-01-01T00:00:00.000Z',
  played: false,
  ...overrides,
});

export const makePodcast = (
  id: string,
  overrides: Partial<Podcast> = {},
): Podcast => ({
  id,
  title: `Podcast ${id}`,
  author: 'Host',
  rssUrl: `https://example.com/${id}/feed.xml`,
  artworkUrl: `https://example.com/${id}.jpg`,
  description: `About ${id}`,
  subscribeDate: '2026-01-01T00:00:00.000Z',
  lastUpdated: '2026-06-01T00:00:00.000Z',
  episodes: [],
  ...overrides,
});

export const makeHistory = (
  episodeId: string,
  completedAt: string,
): ListeningHistory => ({
  podcast: makePodcast('pod-1', { episodes: [makeEpisode('x')] }),
  episode: makeEpisode(episodeId),
  completedAt,
  completionPercentage: 100,
});
