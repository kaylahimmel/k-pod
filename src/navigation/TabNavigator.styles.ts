import { StyleSheet } from 'react-native';
import { ThemeColors } from '../constants';

export const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    tabBar: {
      backgroundColor: colors.cardBackground,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      paddingTop: 4,
      // Keeps Library and Settings clear of the screen's rounded corners
      paddingHorizontal: 12,
    },
    // The icon and label need about 50 points, more than the bar leaves above
    // the bottom safe area, so the labels hung out below their own buttons.
    // This reaches down past them, and nothing on screen moves
    tabBarItem: {
      minHeight: 52,
    },
    tabBarLabel: {
      fontSize: 14,
      fontWeight: '500',
    },
  });
