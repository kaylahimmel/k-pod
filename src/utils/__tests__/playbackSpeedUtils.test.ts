import {
  speedAccessibilityLabel,
  toPlaybackSpeed,
} from '../playbackSpeedUtils';

describe('toPlaybackSpeed', () => {
  it('keeps speeds the app offers as they are', () => {
    expect(toPlaybackSpeed(0.5)).toBe(0.5);
    expect(toPlaybackSpeed(1.2)).toBe(1.2);
    expect(toPlaybackSpeed(2)).toBe(2);
  });

  it('snaps the old 0.25-step speeds to the nearest 0.1 step, rounding ties up', () => {
    expect(toPlaybackSpeed(0.75)).toBe(0.8);
    expect(toPlaybackSpeed(1.25)).toBe(1.3);
    expect(toPlaybackSpeed(1.75)).toBe(1.8);
  });

  it('clamps speeds outside 0.5x to 2x', () => {
    expect(toPlaybackSpeed(0.25)).toBe(0.5);
    expect(toPlaybackSpeed(3)).toBe(2);
  });

  it('falls back to normal speed for anything that is not a number', () => {
    expect(toPlaybackSpeed(undefined)).toBe(1);
    expect(toPlaybackSpeed('1.5')).toBe(1);
    expect(toPlaybackSpeed(NaN)).toBe(1);
  });
});

describe('speedAccessibilityLabel', () => {
  it('reads speeds as words, not "x"', () => {
    expect(speedAccessibilityLabel(1)).toBe('Normal speed');
    expect(speedAccessibilityLabel(1.2)).toBe('1.2 times speed');
  });
});
