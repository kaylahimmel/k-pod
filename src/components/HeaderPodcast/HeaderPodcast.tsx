import React from 'react';
import { View, Text, Image, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FormattedPodcastDetail } from '../../screens/PodcastDetailScreen/PodcastDetail.types';
import { createStyles } from './HeaderPodcast.styles';
import { useThemeColors, useThemedStyles } from '../../hooks';

interface HeaderPodcastProps {
  podcast: FormattedPodcastDetail;
  onUnsubscribe: () => void;
  showFullDescription: boolean;
  onToggleDescription: () => void;
}

export const HeaderPodcast = ({
  podcast,
  onUnsubscribe,
  showFullDescription,
  onToggleDescription,
}: HeaderPodcastProps) => {
  const colors = useThemeColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.header}>
      <View style={styles.headerTop}>
        {/* Cover art often has the show's name printed in it. Apple's audit
            reads text in pictures and flags text VoiceOver can't reach, so
            the image is an element with a name of its own */}
        <Image
          source={{ uri: podcast.artworkUrl }}
          style={styles.artwork}
          accessible
          accessibilityRole='image'
          accessibilityLabel={`${podcast.title} cover art`}
          defaultSource={require('../../../assets/icon.png')}
        />
        <View style={styles.headerInfo}>
          <Text style={styles.title} numberOfLines={2}>
            {podcast.title}
          </Text>
          <Text style={styles.author} numberOfLines={1}>
            {podcast.author}
          </Text>
          <Text style={styles.episodeCount}>{podcast.episodeCountLabel}</Text>
        </View>
      </View>

      <TouchableOpacity onPress={onToggleDescription}>
        <Text
          style={styles.description}
          numberOfLines={showFullDescription ? undefined : 3}
        >
          {podcast.description}
        </Text>
        {podcast.description.length > 150 && (
          <Text style={styles.showMoreText}>
            {showFullDescription ? 'Show less' : 'Show more'}
          </Text>
        )}
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.unsubscribeButton}
        onPress={onUnsubscribe}
      >
        <Ionicons name='checkmark-circle' size={20} color={colors.success} />
        <Text style={styles.unsubscribeText}>Subscribed</Text>
      </TouchableOpacity>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Episodes</Text>
      </View>
    </View>
  );
};
