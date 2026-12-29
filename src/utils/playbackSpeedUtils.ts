import { PLAYBACK_SPEEDS, PlaybackSpeed } from '../models';

/**
 * Snaps any number to the closest speed the app offers. Settings saved before
 * the 0.1-step speeds (0.75, 1.25, 1.75), on this phone or synced from another
 * one, would otherwise leave the Settings picker with nothing highlighted.
 * A tie goes to the faster speed (1.25 becomes 1.3), and anything that isn't
 * a usable number falls back to normal speed.
 */
export function toPlaybackSpeed(value: unknown): PlaybackSpeed {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 1;
  return PLAYBACK_SPEEDS.reduce<PlaybackSpeed>((closest, speed) => {
    const distance = Math.abs(speed - value);
    const closestDistance = Math.abs(closest - value);
    // A tiny tolerance so floating point (1.25 - 1.2 vs 1.3 - 1.25) can't
    // decide a tie
    return distance < closestDistance - 1e-9 ||
      (Math.abs(distance - closestDistance) <= 1e-9 && speed > closest)
      ? speed
      : closest;
  }, 1);
}

/**
 * What VoiceOver/TalkBack reads for a speed. "1.2x" is read as "one point two
 * ex", so screen readers get words instead.
 */
export function speedAccessibilityLabel(speed: PlaybackSpeed): string {
  return speed === 1 ? 'Normal speed' : `${speed} times speed`;
}
