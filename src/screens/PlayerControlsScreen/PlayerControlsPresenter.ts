import { PlaybackSpeed } from '../../models';
import { SettingOption } from '../../components';

/**
 * Available playback speed options. Screen readers get words instead of
 * "0.75x", which Apple's accessibility audit flags as not human-readable.
 */
export const SPEED_OPTIONS: SettingOption<PlaybackSpeed>[] = [
  { value: 0.5, label: '0.5x', accessibilityLabel: '0.5 times speed' },
  { value: 0.75, label: '0.75x', accessibilityLabel: '0.75 times speed' },
  { value: 1, label: '1x (Normal)', accessibilityLabel: 'Normal speed' },
  { value: 1.25, label: '1.25x', accessibilityLabel: '1.25 times speed' },
  { value: 1.5, label: '1.5x', accessibilityLabel: '1.5 times speed' },
  { value: 1.75, label: '1.75x', accessibilityLabel: '1.75 times speed' },
  { value: 2, label: '2x', accessibilityLabel: '2 times speed' },
];

/**
 * Available skip forward duration options
 */
export const SKIP_FORWARD_OPTIONS: SettingOption<number>[] = [
  { value: 10, label: '10 seconds' },
  { value: 15, label: '15 seconds' },
  { value: 30, label: '30 seconds' },
  { value: 45, label: '45 seconds' },
  { value: 60, label: '60 seconds' },
];

/**
 * Available skip backward duration options
 */
export const SKIP_BACKWARD_OPTIONS: SettingOption<number>[] = [
  { value: 5, label: '5 seconds' },
  { value: 10, label: '10 seconds' },
  { value: 15, label: '15 seconds' },
  { value: 30, label: '30 seconds' },
];
