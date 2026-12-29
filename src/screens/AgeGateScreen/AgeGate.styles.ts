import { StyleSheet } from 'react-native';
import { ThemeColors } from '../../constants';

export const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      justifyContent: 'center',
      paddingHorizontal: 32,
      backgroundColor: colors.background,
    },
    title: {
      fontSize: 24,
      fontWeight: '700',
      color: colors.textPrimary,
      textAlign: 'center',
      marginBottom: 12,
    },
    message: {
      fontSize: 17,
      lineHeight: 24,
      color: colors.textSecondary,
      textAlign: 'center',
      marginBottom: 32,
    },
    button: {
      backgroundColor: colors.primaryFill,
      borderRadius: 12,
      paddingVertical: 14,
      alignItems: 'center',
      marginBottom: 16,
    },
    buttonText: {
      fontSize: 17,
      fontWeight: '600',
      color: colors.onPrimary,
    },
    link: {
      paddingVertical: 12,
      alignItems: 'center',
    },
    linkText: {
      fontSize: 17,
      color: colors.primary,
    },
  });
