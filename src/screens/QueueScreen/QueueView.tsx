import React, { useCallback, useMemo } from 'react';
import { View } from 'react-native';
import ReorderableList, {
  ReorderableListReorderEvent,
  useIsActive,
  useReorderableDrag,
} from 'react-native-reorderable-list';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useQueueViewModel } from './QueueViewModel';
import { FormattedQueueItem, QueueViewProps } from './Queue.types';
import { createStyles } from './Queue.styles';
import { CardQueueItem, HeaderQueue, StateEmpty } from '../../components';
import { useThemedStyles } from '../../hooks';

interface QueueListItemProps {
  item: FormattedQueueItem;
  onRemove: (id: string) => void;
  onPlay: (item: FormattedQueueItem) => void;
  onPress: (item: FormattedQueueItem) => void;
}

// One draggable row. useReorderableDrag and useIsActive only work inside a
// ReorderableList cell, so they live here rather than in CardQueueItem, which
// also renders the currently playing episode in the list header (not a cell).
const QueueListItem = ({
  item,
  onRemove,
  onPlay,
  onPress,
}: QueueListItemProps) => {
  const drag = useReorderableDrag();
  const isActive = useIsActive();

  return (
    <CardQueueItem
      item={item}
      drag={drag}
      isActive={isActive}
      onRemove={() => onRemove(item.id)}
      onPlay={() => onPlay(item)}
      onPress={() => onPress(item)}
    />
  );
};

export const QueueView = ({ onEpisodePress, onPlayItem }: QueueViewProps) => {
  const styles = useThemedStyles(createStyles);
  const viewModel = useQueueViewModel(onEpisodePress, onPlayItem);

  // Get currently playing item and all other items (must be before early return)
  const currentlyPlayingItem = viewModel.currentlyPlaying;
  const otherItems = useMemo(
    () => viewModel.displayQueue.filter((item) => !item.isCurrentlyPlaying),
    [viewModel.displayQueue],
  );

  const { handleRemoveFromQueue, handlePlayItem, handleEpisodePress } =
    viewModel;

  const renderItem = useCallback(
    ({ item }: { item: FormattedQueueItem }) => (
      <QueueListItem
        item={item}
        onRemove={handleRemoveFromQueue}
        onPlay={handlePlayItem}
        onPress={handleEpisodePress}
      />
    ),
    [handleRemoveFromQueue, handlePlayItem, handleEpisodePress],
  );

  // The list only holds the upcoming items, so `from`/`to` are list indices.
  // Translate them into real queue indices through each item's id
  const { displayQueue, handleReorder } = viewModel;
  const handleListReorder = useCallback(
    ({ from, to }: ReorderableListReorderEvent) => {
      const fromItem = otherItems[from];
      const toItem = otherItems[to];
      if (!fromItem || !toItem) {
        return;
      }

      const actualFromIndex = displayQueue.findIndex(
        (item) => item && item.id === fromItem.id,
      );
      const actualToIndex = displayQueue.findIndex(
        (item) => item && item.id === toItem.id,
      );
      if (actualFromIndex === -1 || actualToIndex === -1) {
        return;
      }

      handleReorder(actualFromIndex, actualToIndex);
    },
    [otherItems, displayQueue, handleReorder],
  );

  if (viewModel.isEmpty) {
    return (
      <View style={styles.container}>
        <StateEmpty
          icon='list-outline'
          title='Your Queue is Empty'
          message='Add episodes to your queue from any podcast to listen to them next'
        />
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={styles.container}>
      <HeaderQueue
        count={viewModel.queueStats.count}
        remainingTime={viewModel.queueStats.remainingTime}
        onClear={viewModel.handleClearQueue}
        hasItems={viewModel.hasItems}
      />

      {viewModel.hasItems && (
        <View style={styles.queueListContainer}>
          {/* The currently playing episode is the list's header, not one of
              its items: it scrolls with the list, but stays out of `data`
              so it can't be dragged */}
          <ReorderableList
            data={otherItems}
            ListHeaderComponent={
              currentlyPlayingItem ? (
                // Keyed so a new episode here starts with its trash button
                // closed, rather than inheriting the swipe of the last one
                <CardQueueItem
                  key={currentlyPlayingItem.id}
                  item={currentlyPlayingItem}
                  drag={() => {}}
                  isActive={false}
                  onRemove={() =>
                    viewModel.handleRemoveFromQueue(currentlyPlayingItem.id)
                  }
                  onPlay={() =>
                    viewModel.handlePlayCurrentItem(currentlyPlayingItem)
                  }
                  onPress={() =>
                    viewModel.handleEpisodePress(currentlyPlayingItem)
                  }
                  isPlaying={viewModel.isCurrentItemPlaying}
                />
              ) : undefined
            }
            onReorder={handleListReorder}
            keyExtractor={(item) => item.id}
            renderItem={renderItem}
            contentContainerStyle={styles.listContent}
          />
        </View>
      )}
    </GestureHandlerRootView>
  );
};

export default QueueView;
