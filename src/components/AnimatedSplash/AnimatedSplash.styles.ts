import { StyleSheet } from 'react-native';
import { SPLASH_COLORS } from '../../constants/Colors';

// Matches `imageWidth` on the expo-splash-screen plugin in app.json, so the
// JavaScript logo lands on exactly the same pixels as the native one
export const SPLASH_LOGO_SIZE = 200;

// The white mark fills about two thirds of splash-icon.png, so a ring this
// size starts just around the bars
const RING_SIZE = 150;

// Not themed with createStyles: the splash follows the phone's setting, not
// the in-app Dark Mode switch, so the background is picked per render instead
export const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    // Above every screen while the app finishes loading
    zIndex: 10000,
    elevation: 10000,
  },
  ring: {
    position: 'absolute',
    width: RING_SIZE,
    height: RING_SIZE,
    borderRadius: RING_SIZE / 2,
    borderWidth: 3,
    borderColor: SPLASH_COLORS.ring,
  },
  logo: {
    width: SPLASH_LOGO_SIZE,
    height: SPLASH_LOGO_SIZE,
  },
});
