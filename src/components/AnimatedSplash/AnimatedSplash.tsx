import React, { useEffect, useRef, useState } from 'react';
import { Appearance } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import Animated, {
  Easing,
  SharedValue,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { SPLASH_COLORS } from '../../constants/Colors';
import { styles } from './AnimatedSplash.styles';

// One beat of the logo: it swells and settles in this time
export const PULSE_DURATION_MS = 1200;
// The splash stays up at least one full beat, so a fast start still shows
// the animation instead of a flicker. Lower it to make start-up snappier
export const MIN_VISIBLE_MS = PULSE_DURATION_MS;
export const FADE_OUT_MS = 300;
// If the logo image never reports that it has loaded, hide the native
// splash anyway so the app can't get stuck behind it
export const NATIVE_HIDE_FALLBACK_MS = 500;

const PULSE_SCALE = 1.06;
const RING_START_SCALE = 0.9;
const RING_END_SCALE = 2.2;
const RING_START_OPACITY = 0.45;

const LOGO = require('../../../assets/splash-icon.png');

interface AnimatedSplashProps {
  // True once the app has what it needs to show its first real screen
  isAppReady: boolean;
  // Called after the fade-out, so the parent can unmount the splash
  onFinish: () => void;
}

// One sound-wave ring: grows outward from behind the logo while fading out,
// then starts again. `progress` runs 0 to 1 over each beat
const useRingStyle = (progress: SharedValue<number>) =>
  useAnimatedStyle(() => ({
    opacity: RING_START_OPACITY * (1 - progress.value),
    transform: [
      {
        scale:
          RING_START_SCALE +
          (RING_END_SCALE - RING_START_SCALE) * progress.value,
      },
    ],
  }));

/**
 * A JavaScript copy of the native splash screen that animates.
 *
 * The native splash is a still image that iOS and Android draw before any
 * JavaScript runs, so it can't move. This component draws the same
 * background and logo in the same place, hides the native splash once its
 * copy is on screen (so the switch is invisible), pulses the logo and sends
 * two rings out from behind it like sound, then fades away once the app is
 * ready.
 *
 * Every animated value is a transform or opacity driven by Reanimated on the
 * UI thread, so it keeps running smoothly even while JavaScript is busy
 * starting the app, and it costs no React re-renders.
 */
export const AnimatedSplash = ({
  isAppReady,
  onFinish,
}: AnimatedSplashProps) => {
  // Read once: the native splash used the phone's setting at launch, before
  // the in-app Dark Mode override (useAppearancePreference) was applied
  const [backgroundColor] = useState(() =>
    Appearance.getColorScheme() === 'dark'
      ? SPLASH_COLORS.dark
      : SPLASH_COLORS.light,
  );
  const reduceMotion = useReducedMotion();
  const [minTimeElapsed, setMinTimeElapsed] = useState(false);
  const hasHiddenNative = useRef(false);

  const pulse = useSharedValue(1);
  const ringA = useSharedValue(0);
  const ringB = useSharedValue(0);
  const opacity = useSharedValue(1);

  const hideNativeSplash = () => {
    if (hasHiddenNative.current) return;
    hasHiddenNative.current = true;
    SplashScreen.hide();
  };

  // Start the loops. With Reduce Motion on, the logo holds still and the
  // rings aren't drawn
  useEffect(() => {
    if (reduceMotion) return;
    const half = PULSE_DURATION_MS / 2;
    const ease = Easing.inOut(Easing.quad);
    pulse.value = withRepeat(
      withSequence(
        withTiming(PULSE_SCALE, { duration: half, easing: ease }),
        withTiming(1, { duration: half, easing: ease }),
      ),
      -1,
    );
    const ring = {
      duration: PULSE_DURATION_MS,
      easing: Easing.out(Easing.quad),
    };
    ringA.value = withRepeat(withTiming(1, ring), -1);
    ringB.value = withDelay(half, withRepeat(withTiming(1, ring), -1));
    return () => {
      cancelAnimation(pulse);
      cancelAnimation(ringA);
      cancelAnimation(ringB);
    };
  }, [reduceMotion, pulse, ringA, ringB]);

  // Minimum time on screen, plus the safety net for the native splash
  useEffect(() => {
    const minTimer = setTimeout(() => setMinTimeElapsed(true), MIN_VISIBLE_MS);
    const fallbackTimer = setTimeout(hideNativeSplash, NATIVE_HIDE_FALLBACK_MS);
    return () => {
      clearTimeout(minTimer);
      clearTimeout(fallbackTimer);
    };
  }, []);

  // Fade out once the app is ready and the splash has had its moment. The
  // unmount runs on a JS timer matching the fade, rather than the animation's
  // completion callback, so it happens even if the animation is interrupted
  useEffect(() => {
    if (!isAppReady || !minTimeElapsed) return;
    opacity.value = withTiming(0, { duration: FADE_OUT_MS });
    const finishTimer = setTimeout(onFinish, FADE_OUT_MS);
    return () => clearTimeout(finishTimer);
  }, [isAppReady, minTimeElapsed, onFinish, opacity]);

  const containerStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));
  const logoStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
  }));
  const ringAStyle = useRingStyle(ringA);
  const ringBStyle = useRingStyle(ringB);

  return (
    <Animated.View
      style={[styles.container, { backgroundColor }, containerStyle]}
      // Decorative: VoiceOver and TalkBack skip it, and taps fall through
      // to the app as soon as it starts fading
      pointerEvents={isAppReady && minTimeElapsed ? 'none' : 'auto'}
      accessibilityElementsHidden
      importantForAccessibility='no-hide-descendants'
      testID='animated-splash'
    >
      {reduceMotion ? null : (
        <>
          <Animated.View style={[styles.ring, ringAStyle]} />
          <Animated.View style={[styles.ring, ringBStyle]} />
        </>
      )}
      <Animated.Image
        source={LOGO}
        style={[styles.logo, logoStyle]}
        resizeMode='contain'
        // The copy is painted, so swap out the native splash underneath it
        onLoadEnd={hideNativeSplash}
      />
    </Animated.View>
  );
};
