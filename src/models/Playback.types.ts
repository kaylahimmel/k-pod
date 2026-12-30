import { Episode } from './Episode.types';
import { Podcast } from './Podcast.types';

/**
 * Every playback speed the app offers: 0.5x to 2x in 0.1 steps. Both speed
 * pickers (the Full Player's and Settings' default speed) list exactly these,
 * and the PlaybackSpeed type is derived from this list, so the two can't drift
 * apart.
 */
export const PLAYBACK_SPEEDS = [
  0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 1.9, 2,
] as const;

export type PlaybackSpeed = (typeof PLAYBACK_SPEEDS)[number];

export interface PlaybackState {
  currentEpisodeId: string | null; // ID of the currently playing episode
  position: number; // Current playback position in seconds
  duration: number; // Total duration of the episode in seconds
  isPlaying: boolean; // Whether playback is currently active
  speed: PlaybackSpeed; // Playback speed (0.5x to 2x)
}

/**
 * Snapshot of the current playback state returned by AudioPlayerService.getStatus().
 * Uses seconds throughout so consumers never deal with vendor-specific units.
 */
export interface PlaybackStatus {
  positionSeconds: number;
  durationSeconds: number;
  isPlaying: boolean;
}

/**
 * Callback types for playback events
 */
export type OnProgressCallback = (position: number, duration: number) => void;
/**
 * Receives the id of the episode that finished, which can differ from the
 * player store's current episode: the store switches to a newly tapped episode
 * before the old player is released, so the old one can still finish
 */
export type OnEndCallback = (finishedEpisodeId: string | null) => void;
export type OnErrorCallback = (error: string) => void;
export type OnPlayingChangeCallback = (
  isPlaying: boolean,
  position: number,
) => void;

export interface PlayerStore {
  currentEpisode: Episode | null;
  currentPodcast: Podcast | null;
  isPlaying: boolean;
  position: number; // Current playback position in seconds
  duration: number; // Total episode duration in seconds
  speed: PlaybackSpeed; // Playback speed (0.5 to 2.0)
  setCurrentEpisode: (episode: Episode | null) => void;
  setCurrentPodcast: (podcast: Podcast | null) => void;
  setIsPlaying: (isPlaying: boolean) => void;
  setPosition: (position: number) => void;
  setDuration: (duration: number) => void;
  setSpeed: (speed: PlaybackSpeed) => void;
  reset: () => void; // Reset player to initial state
}
