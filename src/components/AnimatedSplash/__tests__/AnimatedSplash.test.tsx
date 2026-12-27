import React from 'react';
import { Appearance, StyleSheet } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';
import * as SplashScreen from 'expo-splash-screen';
import {
  AnimatedSplash,
  FADE_OUT_MS,
  MIN_VISIBLE_MS,
  NATIVE_HIDE_FALLBACK_MS,
} from '../AnimatedSplash';
import { SPLASH_COLORS } from '../../../constants/Colors';

jest.mock('expo-splash-screen', () => ({
  hide: jest.fn(),
  preventAutoHideAsync: jest.fn(() => Promise.resolve(true)),
}));

const getSplash = (utils: ReturnType<typeof render>) =>
  utils.UNSAFE_getByProps({ testID: 'animated-splash' });

describe('AnimatedSplash', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('hides the native splash once its logo has loaded', () => {
    const utils = render(
      <AnimatedSplash isAppReady={false} onFinish={jest.fn()} />,
    );

    fireEvent(utils.UNSAFE_getByProps({ resizeMode: 'contain' }), 'loadEnd');

    expect(SplashScreen.hide).toHaveBeenCalledTimes(1);
  });

  it('hides the native splash anyway if the logo never reports loading', () => {
    render(<AnimatedSplash isAppReady={false} onFinish={jest.fn()} />);
    expect(SplashScreen.hide).not.toHaveBeenCalled();

    act(() => {
      jest.advanceTimersByTime(NATIVE_HIDE_FALLBACK_MS);
    });

    expect(SplashScreen.hide).toHaveBeenCalledTimes(1);
  });

  it('only hides the native splash once', () => {
    const utils = render(
      <AnimatedSplash isAppReady={false} onFinish={jest.fn()} />,
    );

    fireEvent(utils.UNSAFE_getByProps({ resizeMode: 'contain' }), 'loadEnd');
    act(() => {
      jest.advanceTimersByTime(NATIVE_HIDE_FALLBACK_MS);
    });

    expect(SplashScreen.hide).toHaveBeenCalledTimes(1);
  });

  it('stays up for the minimum time even when the app is already ready', () => {
    const onFinish = jest.fn();
    render(<AnimatedSplash isAppReady onFinish={onFinish} />);

    const advance = (ms: number) =>
      act(() => {
        jest.advanceTimersByTime(ms);
      });

    advance(MIN_VISIBLE_MS - 1);
    expect(onFinish).not.toHaveBeenCalled();

    // The minimum time is up, so the fade starts and runs its course
    advance(1);
    advance(FADE_OUT_MS - 1);
    expect(onFinish).not.toHaveBeenCalled();
    advance(1);
    expect(onFinish).toHaveBeenCalledTimes(1);
  });

  it('waits for the app to be ready before fading out', () => {
    const onFinish = jest.fn();
    const utils = render(
      <AnimatedSplash isAppReady={false} onFinish={onFinish} />,
    );

    act(() => {
      jest.advanceTimersByTime(MIN_VISIBLE_MS * 5);
    });
    expect(onFinish).not.toHaveBeenCalled();

    utils.rerender(<AnimatedSplash isAppReady onFinish={onFinish} />);
    act(() => {
      jest.advanceTimersByTime(FADE_OUT_MS);
    });
    expect(onFinish).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['light', SPLASH_COLORS.light],
    ['dark', SPLASH_COLORS.dark],
  ] as const)(
    'matches the native splash background in %s mode',
    (scheme, color) => {
      jest.spyOn(Appearance, 'getColorScheme').mockReturnValue(scheme);
      const utils = render(
        <AnimatedSplash isAppReady={false} onFinish={jest.fn()} />,
      );

      expect(StyleSheet.flatten(getSplash(utils).props.style)).toEqual(
        expect.objectContaining({ backgroundColor: color }),
      );
    },
  );

  it('is hidden from screen readers', () => {
    const utils = render(
      <AnimatedSplash isAppReady={false} onFinish={jest.fn()} />,
    );

    expect(getSplash(utils).props).toEqual(
      expect.objectContaining({
        accessibilityElementsHidden: true,
        importantForAccessibility: 'no-hide-descendants',
      }),
    );
  });
});
