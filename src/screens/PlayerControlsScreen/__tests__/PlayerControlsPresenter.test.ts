import {
  SKIP_BACKWARD_OPTIONS,
  SKIP_FORWARD_OPTIONS,
  SPEED_OPTIONS,
} from '../PlayerControlsPresenter';

describe('PlayerControlsPresenter', () => {
  it('should have expected speed options', () => {
    expect(SPEED_OPTIONS).toHaveLength(16);
    expect(SPEED_OPTIONS[0]).toEqual({
      value: 0.5,
      label: '0.5x',
      accessibilityLabel: '0.5 times speed',
    });
    expect(SPEED_OPTIONS[5]).toEqual({
      value: 1,
      label: '1x (Normal)',
      accessibilityLabel: 'Normal speed',
    });
    expect(SPEED_OPTIONS[15]).toEqual({
      value: 2,
      label: '2x',
      accessibilityLabel: '2 times speed',
    });
  });

  it('steps by 0.1 from 0.5x to 2x', () => {
    expect(SPEED_OPTIONS.map((option) => option.value)).toEqual([
      0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 1.9,
      2,
    ]);
    expect(SPEED_OPTIONS[7]).toEqual({
      value: 1.2,
      label: '1.2x',
      accessibilityLabel: '1.2 times speed',
    });
  });

  it('gives every speed a spoken label without "x"', () => {
    SPEED_OPTIONS.forEach((option) => {
      expect(option.accessibilityLabel).toMatch(/speed$/);
      expect(option.accessibilityLabel).not.toMatch(/\dx/);
    });
  });

  it('should have expected skip forward options', () => {
    expect(SKIP_FORWARD_OPTIONS).toHaveLength(5);
    expect(SKIP_FORWARD_OPTIONS[0]).toEqual({ value: 10, label: '10 seconds' });
    expect(SKIP_FORWARD_OPTIONS[2]).toEqual({ value: 30, label: '30 seconds' });
  });

  it('should have expected skip backward options', () => {
    expect(SKIP_BACKWARD_OPTIONS).toHaveLength(4);
    expect(SKIP_BACKWARD_OPTIONS[0]).toEqual({ value: 5, label: '5 seconds' });
    expect(SKIP_BACKWARD_OPTIONS[2]).toEqual({
      value: 15,
      label: '15 seconds',
    });
  });
});
