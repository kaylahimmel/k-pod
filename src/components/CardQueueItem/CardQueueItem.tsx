import React from 'react';
import { View, Text, Image, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Swipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import Animated, {
  Extrapolation,
  interpolate,
  SharedValue,
  useAnimatedStyle,
} from 'react-native-reanimated';
import { FormattedQueueItem } from '../../screens/QueueScreen/Queue.types';
import { createStyles } from './CardQueueItem.styles';
import { OpacityDecorator } from 'react-native-draggable-flatlist';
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
// When a long-press starts a drag, OpacityDecorator fades the card, and the red
// box showed through as a flash that settled to pink. So the whole action stays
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

interface CardQueueItemProps {
  item: FormattedQueueItem;
  drag: () => void;
  isActive: boolean;
  onRemove: () => void;
  onPlay: () => void;
  onPress: () => void;
  isDraggable?: boolean;
  isPlaying?: boolean;
}

export const CardQueueItem = ({
  item,
  drag,
  isActive,
  onRemove,
  onPlay,
  onPress,
  isDraggable = true,
  isPlaying = false,
}: CardQueueItemProps) => {
  const colors = useThemeColors();
  const styles = useThemedStyles(createStyles);
  const renderRightActions = (
    _progress: SharedValue<number>,
    translation: SharedValue<number>,
  ) => <DeleteAction translation={translation} onRemove={onRemove} />;

  const cardContent = (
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
      >
        <View style={styles.queueItemContent}>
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
            <Image
              source={{ uri: item.podcastArtworkUrl }}
              style={styles.queueItemArtwork}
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

          <View style={styles.queueItemInfo}>
            <Text style={styles.queueItemTitle} numberOfLines={2}>
              {item.displayTitle}
            </Text>
            <Text style={styles.queueItemPodcast} numberOfLines={1}>
              {item.podcastTitle}
            </Text>
            <View style={styles.queueItemMeta}>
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

          <View style={styles.queueItemActions}>
            <TouchableOpacity
              style={styles.playButton}
              onPress={onPlay}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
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
                size={32}
                color={colors.primary}
              />
            </TouchableOpacity>
          </View>
        </View>
      </TouchableOpacity>
    </Swipeable>
  );

  return isDraggable ? (
    <OpacityDecorator>{cardContent}</OpacityDecorator>
  ) : (
    cardContent
  );
};
