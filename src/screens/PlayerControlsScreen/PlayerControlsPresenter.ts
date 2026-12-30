import { PLAYBACK_SPEEDS, PlaybackSpeed } from '../../models';
import { speedAccessibilityLabel } from '../../utils';
import { SettingOption } from '../../components';

/**
 * Available playback speed options: the same 0.1-step list the Full Player's
 * picker uses. Screen readers get words instead of "1.2x", which Apple's
 * accessibility audit flags as not human-readable.
 */
export const SPEED_OPTIONS: SettingOption<PlaybackSpeed>[] =
  PLAYBACK_SPEEDS.map((speed) => ({
    value: speed,
    label: speed === 1 ? '1x (Normal)' : `${speed}x`,
    accessibilityLabel: speedAccessibilityLabel(speed),
  }));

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
