import { StyleSheet } from 'react-native';
import { ThemeColors } from '../../constants';

export const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    explanation: {
      fontSize: 18,
      lineHeight: 25,
      color: colors.textPrimary,
    },
    // Red instead of the usual purple, because this button destroys data
    deleteButton: {
      backgroundColor: colors.danger,
    },
  });
