import React from 'react';
import { View, Text, TouchableOpacity, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { createStyles } from './CardDiscoverPodcast.styles';
import { FormattedDiscoveryPodcast } from '../../screens/DiscoverScreen/Discover.types';
import { useThemeColors, useThemedStyles } from '../../hooks';

interface DiscoveryPodcastCardProps {
  podcast: FormattedDiscoveryPodcast;
  isSubscribed: boolean;
  onPress: () => void;
  onSubscribe: () => void;
}

export const DiscoveryPodcastCard = ({
  podcast,
  isSubscribed: subscribed,
  onPress,
  onSubscribe,
}: DiscoveryPodcastCardProps) => {
  const colors = useThemeColors();
  const styles = useThemedStyles(createStyles);
  return (
    <TouchableOpacity
      style={styles.podcastCard}
      onPress={onPress}
      accessibilityRole='button'
    >
      <Image
        source={{ uri: podcast.artworkUrl }}
        style={styles.podcastArtwork}
        defaultSource={require('../../../assets/icon.png')}
      />
      <View style={styles.podcastInfo}>
        <Text style={styles.podcastTitle} numberOfLines={2}>
          {podcast.displayTitle}
        </Text>
        <Text style={styles.podcastAuthor} numberOfLines={1}>
          {podcast.author}
        </Text>
        <View style={styles.podcastMeta}>
          <Text style={styles.podcastGenre}>{podcast.genre}</Text>
          <Text style={styles.podcastEpisodes}>
            {podcast.episodeCountLabel}
          </Text>
        </View>
      </View>
      <TouchableOpacity
        style={[styles.subscribeButton, subscribed && styles.subscribedButton]}
        onPress={onSubscribe}
        disabled={subscribed}
        accessibilityRole='button'
        accessibilityLabel={
          subscribed
            ? `Subscribed to ${podcast.displayTitle}`
            : `Subscribe to ${podcast.displayTitle}`
        }
        accessibilityState={{ disabled: subscribed }}
      >
        {subscribed ? (
          <Ionicons name='checkmark' size={16} color={colors.success} />
        ) : (
          <Ionicons name='add' size={16} color={colors.primary} />
        )}
      </TouchableOpacity>
    </TouchableOpacity>
  );
};
