import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { TouchableOpacity } from 'react-native';
import { CardQueueItem } from '../CardQueueItem';
import { createMockFormattedQueueItem } from '../../../__mocks__';

// The real swipeable needs a native gesture runtime, so render the card and
// its right-hand actions side by side, the way they look once swiped open
jest.mock('react-native-gesture-handler/ReanimatedSwipeable', () => {
  const MockSwipeable = ({
    children,
    renderRightActions,
  }: {
    children: React.ReactNode;
    renderRightActions?: (
      progress: { value: number },
      translation: { value: number },
    ) => React.ReactNode;
  }) => (
    <>
      {children}
      {renderRightActions?.({ value: 1 }, { value: -100 })}
    </>
  );
  return { __esModule: true, default: MockSwipeable };
});

describe('CardQueueItem', () => {
  const mockDrag = jest.fn();
  const mockOnRemove = jest.fn();
  const mockOnPlay = jest.fn();
  const mockOnPress = jest.fn();
  const mockQueueItem = createMockFormattedQueueItem();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('press feedback', () => {
    const getCard = (isCurrentlyPlaying: boolean) => {
      const { UNSAFE_getAllByType } = render(
        <CardQueueItem
          item={createMockFormattedQueueItem({ isCurrentlyPlaying })}
          drag={mockDrag}
          isActive={false}
          onRemove={mockOnRemove}
          onPlay={mockOnPlay}
          onPress={mockOnPress}
        />,
      );
      return UNSAFE_getAllByType(TouchableOpacity).find(
        (touchable) => touchable.props.onPress === mockOnPress,
      );
    };

    it('does not fade the currently playing card when pressed', () => {
      expect(getCard(true)?.props.activeOpacity).toBe(1);
    });

    it('keeps the default fade on other cards', () => {
      expect(getCard(false)?.props.activeOpacity).toBeUndefined();
    });
  });

  describe('play button icon', () => {
    const renderCard = (isPlaying?: boolean) =>
      render(
        <CardQueueItem
          item={mockQueueItem}
          drag={mockDrag}
          isActive={false}
          onRemove={mockOnRemove}
          onPlay={mockOnPlay}
          onPress={mockOnPress}
          isPlaying={isPlaying}
        />,
      );

    it('shows pause while its episode is playing', () => {
      expect(renderCard(true).getByText('pause-circle')).toBeTruthy();
    });

    it('shows play otherwise', () => {
      expect(renderCard().getByText('play-circle')).toBeTruthy();
    });
  });

  it('renders queue item information correctly', () => {
    const { getByText } = render(
      <CardQueueItem
        item={mockQueueItem}
        drag={mockDrag}
        isActive={false}
        onRemove={mockOnRemove}
        onPlay={mockOnPlay}
        onPress={mockOnPress}
      />,
    );

    expect(getByText(mockQueueItem.displayTitle)).toBeTruthy();
    expect(getByText(mockQueueItem.podcastTitle)).toBeTruthy();
    expect(getByText(mockQueueItem.formattedDuration)).toBeTruthy();
  });

  it('calls onPress when card is pressed', () => {
    const { getByText } = render(
      <CardQueueItem
        item={mockQueueItem}
        drag={mockDrag}
        isActive={false}
        onRemove={mockOnRemove}
        onPlay={mockOnPlay}
        onPress={mockOnPress}
      />,
    );

    fireEvent.press(getByText(mockQueueItem.displayTitle));
    expect(mockOnPress).toHaveBeenCalledTimes(1);
  });

  it('renders with currently playing styling', () => {
    const playingItem = createMockFormattedQueueItem({
      isCurrentlyPlaying: true,
      positionLabel: '15:30 / 1:00:00',
    });

    const { getByText, toJSON } = render(
      <CardQueueItem
        item={playingItem}
        drag={mockDrag}
        isActive={false}
        onRemove={mockOnRemove}
        onPlay={mockOnPlay}
        onPress={mockOnPress}
      />,
    );

    expect(getByText('15:30 / 1:00:00')).toBeTruthy();
    expect(toJSON()).toBeTruthy();
  });

  it('renders with active/dragging styling', () => {
    const { toJSON } = render(
      <CardQueueItem
        item={mockQueueItem}
        drag={mockDrag}
        isActive={true}
        onRemove={mockOnRemove}
        onPlay={mockOnPlay}
        onPress={mockOnPress}
      />,
    );

    expect(toJSON()).toBeTruthy();
  });

  it('renders with custom queue item data', () => {
    const customItem = createMockFormattedQueueItem({
      displayTitle: 'Custom Episode',
      podcastTitle: 'Custom Podcast',
      formattedDuration: '45:00',
    });

    const { getByText } = render(
      <CardQueueItem
        item={customItem}
        drag={mockDrag}
        isActive={false}
        onRemove={mockOnRemove}
        onPlay={mockOnPlay}
        onPress={mockOnPress}
      />,
    );

    expect(getByText('Custom Episode')).toBeTruthy();
    expect(getByText('Custom Podcast')).toBeTruthy();
    expect(getByText('45:00')).toBeTruthy();
  });

  it('removes the episode when the swipe-revealed trash button is tapped', () => {
    const { getByText } = render(
      <CardQueueItem
        item={mockQueueItem}
        drag={mockDrag}
        isActive={false}
        onRemove={mockOnRemove}
        onPlay={mockOnPlay}
        onPress={mockOnPress}
      />,
    );

    fireEvent.press(getByText('trash'));

    expect(mockOnRemove).toHaveBeenCalledTimes(1);
  });

  // VoiceOver reads these names aloud, and the Maestro end-to-end flows
  // find buttons by them, so an icon-only button needs one
  describe('accessibility', () => {
    const renderCard = (isPlaying = false, isCurrentlyPlaying = false) =>
      render(
        <CardQueueItem
          item={createMockFormattedQueueItem({ isCurrentlyPlaying })}
          drag={mockDrag}
          isActive={false}
          onRemove={mockOnRemove}
          onPlay={mockOnPlay}
          onPress={mockOnPress}
          isPlaying={isPlaying}
        />,
      );
    const title = createMockFormattedQueueItem().displayTitle;

    it('names the play button after the episode', () => {
      expect(renderCard().getByLabelText(`Play ${title}`)).toBeTruthy();
    });

    it('names the pause button while the episode plays', () => {
      expect(renderCard(true).getByLabelText(`Pause ${title}`)).toBeTruthy();
    });

    it('names the swipe-revealed remove button', () => {
      const { getByLabelText } = renderCard();
      fireEvent.press(getByLabelText('Remove from queue'));
      expect(mockOnRemove).toHaveBeenCalledTimes(1);
    });

    it('names the drag handle, disabled for the playing episode', () => {
      expect(renderCard().getByLabelText(`Reorder ${title}`)).toBeEnabled();
      expect(
        renderCard(false, true).getByLabelText(`Reorder ${title}`),
      ).toBeDisabled();
    });
  });

  describe('as separate controls for screen readers', () => {
    const renderCard = (isCurrentlyPlaying = false) =>
      render(
        <CardQueueItem
          item={createMockFormattedQueueItem({
            isCurrentlyPlaying,
            positionLabel: 'Now Playing',
          })}
          drag={mockDrag}
          isActive={false}
          onRemove={mockOnRemove}
          onPlay={mockOnPlay}
          onPress={mockOnPress}
        />,
      );
    const { displayTitle, podcastTitle, formattedDuration } =
      createMockFormattedQueueItem();
    const label = `${displayTitle}, ${podcastTitle} · ${formattedDuration}`;

    it('keeps the card itself from hiding the controls inside it', () => {
      const card = renderCard()
        .UNSAFE_getAllByType(TouchableOpacity)
        .find((touchable) => touchable.props.onPress === mockOnPress);
      expect(card?.props.accessible).toBe(false);
    });

    it('names the episode, and says when it is playing', () => {
      expect(renderCard().getByLabelText(label)).toBeTruthy();
      expect(
        renderCard(true).getByLabelText(`${label}, Now Playing`),
      ).toBeTruthy();
    });

    it('opens or removes the episode through accessibility actions', () => {
      const info = renderCard().getByLabelText(label);
      fireEvent(info, 'accessibilityAction', {
        nativeEvent: { actionName: 'activate' },
      });
      expect(mockOnPress).toHaveBeenCalledTimes(1);
      expect(mockOnRemove).not.toHaveBeenCalled();

      fireEvent(info, 'accessibilityAction', {
        nativeEvent: { actionName: 'remove' },
      });
      expect(mockOnRemove).toHaveBeenCalledTimes(1);
    });
  });

  it('names the cover art for screen readers', () => {
    const { getByRole } = render(
      <CardQueueItem
        item={mockQueueItem}
        drag={mockDrag}
        isActive={false}
        onRemove={mockOnRemove}
        onPlay={mockOnPlay}
        onPress={mockOnPress}
      />,
    );

    expect(
      getByRole('image', { name: `${mockQueueItem.podcastTitle} cover art` }),
    ).toBeTruthy();
  });
});
