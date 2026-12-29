import {
  Episode,
  Podcast,
  PlaybackSpeed,
  TextSegment,
  RichTextBlock,
} from '../../models';

/**
 * Props passed from FullPlayerScreen to FullPlayerView
 */
export interface FullPlayerViewProps {
  episode: Episode;
  podcast: Podcast;
  onDismiss: () => void;
}

/**
 * Formatted playback time for display
 */
export interface FormattedPlaybackTime {
  current: string;
  remaining: string;
  total: string;
  progress: number; // 0 to 1
}

/**
 * Formatted speed display
 */
export interface FormattedSpeed {
  label: string;
  value: PlaybackSpeed;
}

/**
 * Formatted up next item for preview
 */
export interface FormattedUpNextItem {
  id: string;
  episodeTitle: string;
  podcastTitle: string;
  artworkUrl: string;
  formattedDuration: string;
}

/**
 * Return type of the FullPlayerViewModel hook
 */
export interface FullPlayerViewModel {
  // Display data
  episode: Episode;
  podcast: Podcast;
  playbackTime: FormattedPlaybackTime;
  speedDisplay: FormattedSpeed;
  upNextItem: FormattedUpNextItem | null;
  hasUpNext: boolean;
  descriptionSegments: TextSegment[]; // Flat, for the collapsed 2-line state
  descriptionBlocks: RichTextBlock[]; // Styled blocks, for the expanded state

  // Player state
  isPlaying: boolean;
  position: number;
  duration: number;
  speed: PlaybackSpeed;

  // Handlers
  handlePlayPause: () => void;
  handleSkipForward: () => void;
  handleSkipBackward: () => void;
  handleSeek: (position: number) => void;
  handleSpeedChange: (speed: PlaybackSpeed) => void;
  handleDismiss: () => void;
  handleBack: () => void;
  handleLinkPress: (url: string) => void;
}
