import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { createStyles } from './CardEpisode.styles';
import { FormattedEpisode } from '../../screens/PodcastDetailScreen/PodcastDetail.types';
import { Podcast } from '../../models';
import { useThemeColors, useThemedStyles } from '../../hooks';

interface CardEpisodeProps {
  episode: FormattedEpisode;
  podcast: Podcast;
  onPress: () => void;
  onPlay: () => void;
  onAddToQueue: () => void;
  isInQueue?: boolean;
}

export const CardEpisode = ({
  episode,
  onPress,
  onPlay,
  onAddToQueue,
  isInQueue = false,
}: CardEpisodeProps) => {
  const colors = useThemeColors();
  const styles = useThemedStyles(createStyles);
  return (
    <TouchableOpacity
      style={[styles.episodeCard, episode.played && styles.episodeCardPlayed]}
      onPress={onPress}
      accessibilityRole='button'
      testID='episode-card'
    >
      <View style={styles.episodeContent}>
        <Text
          style={[
            styles.episodeTitle,
            episode.played && styles.episodeTitlePlayed,
          ]}
          numberOfLines={2}
        >
          {episode.displayTitle}
        </Text>
        <Text style={styles.episodeDescription} numberOfLines={2}>
          {episode.truncatedDescription}
        </Text>
        <View style={styles.episodeMeta}>
          <Text style={styles.episodeDate}>{episode.formattedPublishDate}</Text>
          <Text style={styles.episodeDuration}>
            {episode.formattedDuration}
          </Text>
          {episode.played && (
            <View style={styles.playedBadge}>
              <Ionicons
                name='checkmark'
                size={12}
                color={colors.textSecondary}
              />
              <Text style={styles.playedText}>Played</Text>
            </View>
          )}
        </View>
      </View>

      <View style={styles.episodeActions}>
        <TouchableOpacity
          style={styles.actionButton}
          onPress={onPlay}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          accessibilityRole='button'
          accessibilityLabel={`Play ${episode.displayTitle}`}
        >
          <Ionicons name='play-circle' size={36} color={colors.primary} />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.actionButton}
          onPress={onAddToQueue}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          disabled={isInQueue}
          accessibilityRole='button'
          accessibilityLabel={
            isInQueue
              ? `${episode.displayTitle} is in the queue`
              : `Add ${episode.displayTitle} to the queue`
          }
          accessibilityState={{ disabled: isInQueue }}
        >
          <Ionicons
            name={isInQueue ? 'checkmark-circle' : 'add-circle'}
            size={32}
            color={isInQueue ? colors.success : colors.primary}
          />
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );
};
