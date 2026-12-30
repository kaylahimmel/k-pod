import React from 'react';
import {
  AccessibilityActionEvent,
  View,
  Text,
  Image,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Swipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import Animated, {
  Extrapolation,
  interpolate,
  SharedValue,
  useAnimatedStyle,
} from 'react-native-reanimated';
import { FormattedQueueItem } from '../../screens/QueueScreen/Queue.types';
import { createStyles, PLAY_BUTTON_SIZE } from './CardQueueItem.styles';
import { useThemeColors, useThemedStyles } from '../../hooks';

interface DeleteActionProps {
  translation: SharedValue<number>;
  onRemove: () => void;
}

// The trash icon grows from 0 to full size as the card slides 100 points left.
// It's its own component because useAnimatedStyle is a hook, and
// renderRightActions is a plain render callback where hooks can't run.
//
// ReanimatedSwipeable keeps the actions mounted behind the card at all times.
// When a long-press starts a drag, the reorderable list fades the card, and the
// red box showed through as a flash that settled to pink. So the whole action stays
// invisible until the card has actually moved left.
const DeleteAction = ({ translation, onRemove }: DeleteActionProps) => {
  const colors = useThemeColors();
  const styles = useThemedStyles(createStyles);
  const containerStyle = useAnimatedStyle(() => ({
    opacity: interpolate(
      translation.value,
      [-8, 0],
      [1, 0],
      Extrapolation.CLAMP,
    ),
  }));
  const iconStyle = useAnimatedStyle(() => ({
    transform: [
      {
        scale: interpolate(
          translation.value,
          [-100, 0],
          [1, 0],
          Extrapolation.CLAMP,
        ),
      },
    ],
  }));

  return (
    <Animated.View style={containerStyle}>
      <TouchableOpacity
        style={styles.deleteAction}
        onPress={onRemove}
        activeOpacity={0.8}
        accessibilityRole='button'
        accessibilityLabel='Remove from queue'
      >
        <Animated.View style={iconStyle}>
          <Ionicons name='trash' size={24} color={colors.onPrimary} />
        </Animated.View>
      </TouchableOpacity>
    </Animated.View>
  );
};

const PLAY_BUTTON_HIT_SLOP = { top: 6, bottom: 6, left: 6, right: 6 };

interface CardQueueItemProps {
  item: FormattedQueueItem;
  drag: () => void;
  isActive: boolean;
  onRemove: () => void;
  onPlay: () => void;
  onPress: () => void;
  isPlaying?: boolean;
}

export const CardQueueItem = ({
  item,
  drag,
  isActive,
  onRemove,
  onPlay,
  onPress,
  isPlaying = false,
}: CardQueueItemProps) => {
  const colors = useThemeColors();
  const styles = useThemedStyles(createStyles);
  const renderRightActions = (
    _progress: SharedValue<number>,
    translation: SharedValue<number>,
  ) => <DeleteAction translation={translation} onRemove={onRemove} />;

  const episodeLabel = [
    item.displayTitle,
    // Same dot as on screen: Apple's audit compares this with the drawn text
    `${item.podcastTitle} · ${item.formattedDuration}`,
    item.isCurrentlyPlaying && item.positionLabel,
  ]
    .filter(Boolean)
    .join(', ');

  const handleAccessibilityAction = (event: AccessibilityActionEvent) => {
    if (event.nativeEvent.actionName === 'activate') onPress();
    if (event.nativeEvent.actionName === 'remove') onRemove();
  };

  return (
    <Swipeable
      renderRightActions={renderRightActions}
      overshootRight={false}
      friction={2}
    >
      <TouchableOpacity
        style={[
          styles.queueItemContainer,
          item.isCurrentlyPlaying && styles.queueItemPlaying,
          isActive && styles.queueItemDragging,
        ]}
        onPress={onPress}
        onLongPress={item.isCurrentlyPlaying ? undefined : drag}
        delayLongPress={150}
        // This card can't be dragged, so it shouldn't react as if it could
        activeOpacity={item.isCurrentlyPlaying ? 1 : undefined}
        // iOS hides everything inside an accessible element, so as one big
        // button this card kept VoiceOver from reaching the controls in it.
        // The episode info below stands in as the button that opens it
        accessible={false}
        importantForAccessibility='no'
      >
        <View
          style={[
            styles.queueItemContent,
            item.isCurrentlyPlaying && styles.queueItemContentPlaying,
          ]}
        >
          <TouchableOpacity
            style={[
              styles.dragHandle,
              item.isCurrentlyPlaying && styles.dragHandleDisabled,
            ]}
            onLongPress={item.isCurrentlyPlaying ? undefined : drag}
            delayLongPress={0}
            disabled={item.isCurrentlyPlaying}
            accessibilityRole='button'
            accessibilityLabel={`Reorder ${item.displayTitle}`}
            accessibilityHint='Touch and hold, then drag to move'
            accessibilityState={{ disabled: item.isCurrentlyPlaying }}
          >
            <Ionicons name='menu' size={20} color={colors.textSecondary} />
          </TouchableOpacity>

          {item.podcastArtworkUrl ? (
            // Named so the text printed in cover art is reachable by
            // VoiceOver (Apple's audit flags it otherwise)
            <Image
              source={{ uri: item.podcastArtworkUrl }}
              style={styles.queueItemArtwork}
              accessible
              accessibilityRole='image'
              accessibilityLabel={`${item.podcastTitle} cover art`}
            />
          ) : (
            <View style={styles.queueItemArtwork}>
              <Ionicons
                name='musical-notes'
                size={24}
                color={colors.textSecondary}
              />
            </View>
          )}

          <View
            style={[
              styles.queueItemInfo,
              item.isCurrentlyPlaying && styles.queueItemInfoPlaying,
            ]}
            accessible
            accessibilityRole='button'
            accessibilityLabel={episodeLabel}
            // Swiping a card open isn't possible with VoiceOver on, so
            // removing is offered as an action too
            accessibilityActions={[
              { name: 'activate' },
              { name: 'remove', label: 'Remove from queue' },
            ]}
            onAccessibilityAction={handleAccessibilityAction}
          >
            <Text
              style={[
                styles.queueItemTitle,
                item.isCurrentlyPlaying && styles.queueItemTitlePlaying,
              ]}
              numberOfLines={2}
            >
              {item.displayTitle}
            </Text>
            {/* Podcast name and duration share one line to keep cards short.
                The name truncates first, so the duration always shows */}
            <View style={styles.queueItemMeta}>
              <Text style={styles.queueItemPodcast} numberOfLines={1}>
                {item.podcastTitle}
              </Text>
              <Text style={styles.queueItemSeparator}> · </Text>
              <Text style={styles.queueItemDuration}>
                {item.formattedDuration}
              </Text>
              {item.isCurrentlyPlaying && (
                <Text style={styles.queueItemPosition}>
                  {item.positionLabel}
                </Text>
              )}
            </View>
          </View>

          <View
            style={[
              styles.queueItemActions,
              item.isCurrentlyPlaying && styles.queueItemActionsPlaying,
            ]}
          >
            {/* The icon's edge sits on the card's 10-point padding,
                mirroring the drag handle on the left */}
            <TouchableOpacity
              style={styles.playButton}
              onPress={onPlay}
              // 44-point button + 6 on each side = a 56-point tap area,
              // above Apple's 44-point minimum and WCAG 2.2's 24-point one
              hitSlop={PLAY_BUTTON_HIT_SLOP}
              testID='queue-item-play-button'
              accessibilityRole='button'
              accessibilityLabel={
                isPlaying
                  ? `Pause ${item.displayTitle}`
                  : `Play ${item.displayTitle}`
              }
            >
              <Ionicons
                name={isPlaying ? 'pause-circle' : 'play-circle'}
                size={PLAY_BUTTON_SIZE}
                color={colors.primary}
              />
            </TouchableOpacity>
          </View>
        </View>
      </TouchableOpacity>
    </Swipeable>
  );
};
