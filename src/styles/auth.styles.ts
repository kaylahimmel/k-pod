import { StyleSheet } from 'react-native';
import { Edge } from 'react-native-safe-area-context';
import { ThemeColors } from '../constants';

// The auth stack hides the navigation header, and the header was the only
// thing keeping these screens out from under the notch / Dynamic Island and
// the home indicator. Each auth view wraps itself in a SafeAreaView with
// these edges, which pads by the device's real insets, measured natively.
// Left and right are skipped: the app is portrait only
export const AUTH_SAFE_AREA_EDGES: readonly Edge[] = ['top', 'bottom'];

export const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    keyboardAvoider: {
      flex: 1,
    },
    scrollContent: {
      flexGrow: 1,
      paddingHorizontal: 24,
      paddingVertical: 32,
    },
    form: {
      gap: 16,
    },
    fieldContainer: {
      gap: 6,
    },
    label: {
      fontSize: 17,
      fontWeight: '600',
      color: colors.textPrimary,
    },
    inputWrapper: {
      backgroundColor: colors.cardBackground,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 14,
      paddingVertical: 12,
    },
    inputWrapperError: {
      borderColor: colors.danger,
    },
    input: {
      fontSize: 18,
      color: colors.textPrimary,
    },
    errorContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    errorText: {
      fontSize: 17,
      color: colors.danger,
      flex: 1,
    },
    button: {
      backgroundColor: colors.primaryFill,
      borderRadius: 10,
      paddingVertical: 14,
      alignItems: 'center',
      marginTop: 8,
    },
    buttonDisabled: {
      opacity: 0.6,
    },
    buttonText: {
      fontSize: 18,
      fontWeight: '600',
      color: colors.onPrimary,
    },
    successContainer: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      gap: 16,
      padding: 24,
    },
    successIconContainer: {
      width: 72,
      height: 72,
      borderRadius: 36,
      backgroundColor: colors.successFill,
      justifyContent: 'center',
      alignItems: 'center',
    },
  });
