import { StyleSheet } from 'react-native';
import { ThemeColors } from '../../constants';

export const PLAY_BUTTON_SIZE = 32;
// How strongly the playing card is tinted with primary: hex opacity, 8%.
// Colors.test.ts checks the card's text against the result
export const PLAYING_CARD_TINT = '15';
// Gap between the episode info and the play button
const ACTIONS_GAP = 8;
const CARD_PADDING = 10;
// Apple's minimum size for a control. VoiceOver and Apple's audit go by a
// control's own size and ignore hitSlop, so the controls below really are this
// big, with negative margins cancelling out the extra room they'd take up
const MIN_CONTROL_SIZE = 44;
const DRAG_ICON_SIZE = 20;
const DRAG_HANDLE_OVERLAP =
  MIN_CONTROL_SIZE - (CARD_PADDING + DRAG_ICON_SIZE + CARD_PADDING);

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
      padding: CARD_PADDING,
      alignItems: 'center',
    },
    // The playing card stacks the play button over "Now Playing" on the right,
    // so it needs room for both even when the title fits on one line
    queueItemContentPlaying: {
      // Tinted here, over the card's own color. As the card's background it
      // sat on the page's gray, too dark for the gray text (4.1:1)
      backgroundColor: colors.primary + PLAYING_CARD_TINT,
      minHeight: 74,
    },
    dragHandle: {
      width: MIN_CONTROL_SIZE,
      minHeight: MIN_CONTROL_SIZE,
      marginLeft: -CARD_PADDING,
      paddingLeft: CARD_PADDING,
      marginRight: -DRAG_HANDLE_OVERLAP,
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
    // Title at the top, podcast line at the bottom, so "Now Playing" lines up
    // with the bottom of the card while the play button sits at the top
    queueItemInfoPlaying: {
      alignSelf: 'stretch',
      justifyContent: 'space-between',
      // Runs under the play button to the card's edge, so "Now Playing" can
      // line up with the button's right edge and still be inside this box
      marginRight: -(ACTIONS_GAP + PLAY_BUTTON_SIZE),
    },
    queueItemTitle: {
      fontSize: 17,
      fontWeight: '500',
      color: colors.textPrimary,
    },
    // Keeps the title clear of the play button
    queueItemTitlePlaying: {
      paddingRight: ACTIONS_GAP + PLAY_BUTTON_SIZE,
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
      // Pushes the label to the right end of the row
      marginLeft: 'auto',
      paddingLeft: 8,
    },
    queueItemActions: {
      paddingLeft: ACTIONS_GAP,
    },
    playButton: {
      width: MIN_CONTROL_SIZE,
      height: MIN_CONTROL_SIZE,
      margin: -(MIN_CONTROL_SIZE - PLAY_BUTTON_SIZE) / 2,
      alignItems: 'center',
      justifyContent: 'center',
    },
    // On the playing card the button moves to the top, out of the way of
    // the "Now Playing" label underneath it
    queueItemActionsPlaying: {
      alignSelf: 'flex-start',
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
