import { StyleSheet } from 'react-native';
import { ThemeColors } from '../../constants';

export const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    queueItemContainer: {
      backgroundColor: colors.cardBackground,
      marginHorizontal: 16,
      marginVertical: 3,
      borderRadius: 12,
      overflow: 'hidden',
    },
    queueItemPlaying: {
      backgroundColor: colors.primary + '15',
      borderWidth: 1,
      borderColor: colors.primary,
    },
    queueItemDragging: {
      opacity: 0.9,
      shadowColor: colors.shadow,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.3,
      shadowRadius: 8,
      elevation: 8,
    },
    queueItemContent: {
      flexDirection: 'row',
      // The drag handle's left gap and the play button's right gap both
      // come from this padding, so the two edges stay mirrored
      padding: 10,
      alignItems: 'center',
    },
    dragHandle: {
      paddingRight: 10,
      justifyContent: 'center',
    },
    // The playing episode's handle can't be dragged. Fading it marks it
    // disabled, and disabled controls are exempt from contrast minimums
    dragHandleDisabled: {
      opacity: 0.4,
    },
    queueItemArtwork: {
      width: 48,
      height: 48,
      borderRadius: 6,
      backgroundColor: colors.border,
    },
    queueItemInfo: {
      flex: 1,
      marginLeft: 10,
    },
    queueItemTitle: {
      fontSize: 17,
      fontWeight: '500',
      color: colors.textPrimary,
    },
    queueItemMeta: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: 2,
    },
    queueItemPodcast: {
      // Shrinks (and truncates) before the duration does
      flexShrink: 1,
      fontSize: 15,
      color: colors.textSecondary,
    },
    queueItemSeparator: {
      fontSize: 15,
      color: colors.textSecondary,
    },
    queueItemDuration: {
      fontSize: 15,
      color: colors.textSecondary,
    },
    queueItemPosition: {
      fontSize: 15,
      color: colors.primary,
      marginLeft: 8,
    },
    queueItemActions: {
      paddingLeft: 8,
    },
    deleteAction: {
      // Fills the height of the animated wrapper in CardQueueItem's
      // DeleteAction, which the swipeable stretches to the card's height
      flex: 1,
      backgroundColor: colors.danger,
      justifyContent: 'center',
      alignItems: 'center',
      width: 80,
      marginVertical: 3,
      marginRight: 16,
      borderRadius: 12,
    },
  });
