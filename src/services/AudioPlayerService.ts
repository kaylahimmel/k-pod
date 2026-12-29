import {
  AudioMetadata,
  AudioPlayer,
  AudioStatus,
  createAudioPlayer,
  setAudioModeAsync,
} from 'expo-audio';
import { Platform } from 'react-native';
import {
  PlaybackSpeed,
  PlaybackStatus,
  OnEndCallback,
  OnErrorCallback,
  OnPlayingChangeCallback,
  OnProgressCallback,
  ServiceResult,
  Episode,
  Podcast,
} from '../models';

// ============================================
// SINGLETON STATE
// ============================================
let playerInstance: AudioPlayer | null = null;
let statusSubscription: { remove: () => void } | null = null;
let currentEpisodeId: string | null = null;
let isAudioModeConfigured = false;

// While a seek is in flight, expo-audio keeps emitting playbackStatusUpdate
// events with the pre-seek currentTime (and they can arrive after the seekTo
// promise resolves). Progress updates are dropped until the reported time
// catches up to this target, so the UI position can't jump backward
let pendingSeekTarget: number | null = null;
const SEEK_SETTLE_TOLERANCE_SECONDS = 3;

// Set to the landed position when a seek resolves and the service emits it
// directly (the event stream can lag seconds behind on streamed audio).
// Status events reporting a time behind this floor are older data arriving
// late and are dropped; the first event at/past the floor clears it
let seekSettleFloor: number | null = null;

// How close to the end counts as "finished" when play() decides whether to
// restart from the beginning
const REPLAY_THRESHOLD_SECONDS = 0.5;

// Event callbacks
let onProgressCallback: OnProgressCallback | null = null;
let onEndCallback: OnEndCallback | null = null;
let onErrorCallback: OnErrorCallback | null = null;
let onPlayingChangeCallback: OnPlayingChangeCallback | null = null;

// Whether the current player last reported playing, so a change can be
// announced once. null until the new player's first status event
let lastReportedPlaying: boolean | null = null;

// ============================================
// HELPER FUNCTIONS
// ============================================
/**
 * Configure audio mode for background playback
 * This must be called before playing any audio
 */
async function configureAudioMode(): Promise<ServiceResult<void>> {
  if (isAudioModeConfigured) {
    return { success: true, data: undefined };
  }

  try {
    await setAudioModeAsync({
      shouldPlayInBackground: true,
      playsInSilentMode: true,
      // A podcast is speech, so on iOS it takes over audio instead of playing
      // over lowered music. Android uses duckOthers so a notification plays
      // over the episode: doNotMix pauses it there, and it may not resume.
      // This also lets other apps' audio keep playing, lowered, on Android
      interruptionMode: Platform.OS === 'android' ? 'duckOthers' : 'doNotMix',
      shouldRouteThroughEarpiece: false,
    });
    isAudioModeConfigured = true;
    return { success: true, data: undefined };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return {
      success: false,
      error: `Failed to configure audio mode: ${message}`,
    };
  }
}

type StatusWithError = AudioStatus & { error?: string };

/**
 * Handle playback status updates from expo-audio
 * Routes updates to appropriate callbacks
 *
 * Note: expo-audio's AudioStatus type has no error field, but native sends one
 * when a stream fails. Creating a player never fails for a bad connection, so
 * this event is the only sign of it
 */
function handlePlaybackStatusUpdate(status: StatusWithError): void {
  if (status.error) {
    onErrorCallback?.(status.error);
    return;
  }

  if (!status.isLoaded) {
    return;
  }

  // expo-audio's Android duck handling saves the halved volume as the value to
  // restore, so each notification would leave the episode quieter. Undoing it
  // here limits a duck to about a second, until the next status event
  if (
    Platform.OS === 'android' &&
    playerInstance &&
    playerInstance.volume < 1
  ) {
    playerInstance.volume = 1;
  }

  // Drop stale progress from before an in-flight seek landed (far from the
  // target) or from behind the already-emitted landed position (late events);
  // the first update that has caught up clears both guards
  const isStaleSeekUpdate =
    (pendingSeekTarget !== null &&
      Math.abs(status.currentTime - pendingSeekTarget) >
        SEEK_SETTLE_TOLERANCE_SECONDS) ||
    (seekSettleFloor !== null && status.currentTime < seekSettleFloor);

  if (!isStaleSeekUpdate) {
    pendingSeekTarget = null;
    seekSettleFloor = null;

    // Report progress (both values already in seconds)
    if (onProgressCallback) {
      onProgressCallback(status.currentTime, status.duration);
    }
  }

  // Announce play/pause changes, including ones made outside the app (lock
  // screen, Control Center, headphones, a phone call), which never go
  // through the app's own pause button. iOS reports playing: false while
  // buffering too, so buffering counts as still playing. A finished episode
  // is left to the end callback
  const isPlayingNow = Boolean(status.playing || status.isBuffering);
  if (!status.didJustFinish && isPlayingNow !== lastReportedPlaying) {
    const isFirstReport = lastReportedPlaying === null;
    lastReportedPlaying = isPlayingNow;
    if (!isFirstReport) {
      onPlayingChangeCallback?.(isPlayingNow, status.currentTime);
    }
  }

  // Check if playback finished (never dropped, even for stale updates)
  // The status subscription is removed when a player is unloaded, so this
  // event always belongs to the player for currentEpisodeId
  if (status.didJustFinish && onEndCallback) {
    onEndCallback(currentEpisodeId);
  }
}

/**
 * Release the current player instance and clean up resources
 */
function unloadCurrentPlayer(): void {
  pendingSeekTarget = null;
  seekSettleFloor = null;
  lastReportedPlaying = null;
  if (statusSubscription) {
    statusSubscription.remove();
    statusSubscription = null;
  }
  if (playerInstance) {
    try {
      // Drop the lock screen / Control Center session first, or the OS keeps
      // showing transport controls for a player that no longer exists
      playerInstance.setActiveForLockScreen(false);
      // Pause before releasing so the old audio stops immediately rather than
      // whenever the native player is torn down
      playerInstance.pause();
      // release() frees the native player right away (Android's ExoPlayer and
      // media session, iOS's AVPlayer). remove() only dropped it from expo-audio's
      // registry, leaving it alive until JS garbage collection
      playerInstance.release();
    } catch {
      // Ignore removal errors - player may already be released
    }
    playerInstance = null;
    currentEpisodeId = null;
  }
}

// ============================================
// MAIN FUNCTIONS
// ============================================
/**
 * Builds the now-playing metadata the OS shows on the lock screen,
 * Control Center, the Android media notification, and - because both car
 * platforms surface the same media session - CarPlay and Android Auto.
 */
function buildLockScreenMetadata(
  episode: Episode,
  podcast?: Podcast,
): AudioMetadata {
  return {
    title: episode.title,
    artist: podcast?.author,
    albumTitle: podcast?.title,
    artworkUrl: podcast?.artworkUrl,
  };
}

/**
 * Load an episode for playback
 * Unloads any previously loaded episode
 *
 * @param podcast - Optional, used only for lock screen metadata. Playback
 *   still works without it, so callers that lack the podcast aren't blocked.
 */
async function loadEpisode(
  episode: Episode,
  podcast?: Podcast,
): Promise<ServiceResult<void>> {
  // Configure audio mode if not already done
  const modeResult = await configureAudioMode();
  if (!modeResult.success) {
    return modeResult;
  }

  // Unload any existing player
  unloadCurrentPlayer();

  try {
    const player = createAudioPlayer(
      { uri: episode.audioUrl },
      { updateInterval: 1000 },
    );
    statusSubscription = player.addListener(
      'playbackStatusUpdate',
      handlePlaybackStatusUpdate,
    );

    playerInstance = player;
    currentEpisodeId = episode.id;

    // Publish now-playing info so the OS transport controls work. Failing
    // here must not fail the load - audio plays fine without a lock screen.
    try {
      player.setActiveForLockScreen(
        true,
        buildLockScreenMetadata(episode, podcast),
        { showSeekForward: true, showSeekBackward: true },
      );
    } catch {
      // Lock screen controls unavailable on this platform; ignore
    }

    return { success: true, data: undefined };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    // Also notify the error listener so UI wired via setOnError reacts
    if (onErrorCallback) {
      onErrorCallback(message);
    }
    return { success: false, error: `Failed to load episode: ${message}` };
  }
}

/**
 * Start or resume playback
 * Restarts from the beginning if the episode already finished: expo-audio
 * parks the player at the end (unlike expo-av), where play() does nothing
 */
async function play(): Promise<ServiceResult<void>> {
  if (!playerInstance) {
    return { success: false, error: 'No episode loaded' };
  }

  try {
    const { currentTime, duration } = playerInstance;
    const isAtEnd =
      duration > 0 && currentTime >= duration - REPLAY_THRESHOLD_SECONDS;
    if (isAtEnd) {
      // Route through seek() so the settle guard covers the restart too
      await seek(0);
    }

    // A paused player sends no status events, so undo any duck here too
    playerInstance.volume = 1;
    playerInstance.play();
    return { success: true, data: undefined };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return { success: false, error: `Failed to play: ${message}` };
  }
}

/**
 * Pause playback
 */
async function pause(): Promise<ServiceResult<void>> {
  if (!playerInstance) {
    return { success: false, error: 'No episode loaded' };
  }

  try {
    playerInstance.pause();
    return { success: true, data: undefined };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return { success: false, error: `Failed to pause: ${message}` };
  }
}

/**
 * Stop playback and reset position to beginning
 * expo-audio has no stop(), so this is pause + seek to 0
 */
async function stop(): Promise<ServiceResult<void>> {
  if (!playerInstance) {
    return { success: false, error: 'No episode loaded' };
  }

  try {
    playerInstance.pause();
    await playerInstance.seekTo(0, 0, 0);
    return { success: true, data: undefined };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return { success: false, error: `Failed to stop: ${message}` };
  }
}

/**
 * Skip forward by specified seconds
 */
async function skipForward(seconds: number = 15): Promise<ServiceResult<void>> {
  const status = await getStatus();
  if (status.success) {
    return seek(status.data.positionSeconds + seconds);
  }
  return { success: false, error: 'Failed to get current status' };
}

/**
 * Skip backward by specified seconds
 */
async function skipBackward(
  seconds: number = 15,
): Promise<ServiceResult<void>> {
  const status = await getStatus();
  if (status.success) {
    return seek(Math.max(status.data.positionSeconds - seconds, 0));
  }
  return { success: false, error: 'Failed to get current status' };
}

/**
 * Seek to a specific position in seconds
 */
async function seek(positionSeconds: number): Promise<ServiceResult<void>> {
  if (!playerInstance) {
    return { success: false, error: 'No episode loaded' };
  }

  try {
    // Seeks past the end land at the duration, so clamp the settle target
    const knownDuration = playerInstance.duration;
    pendingSeekTarget =
      knownDuration > 0
        ? Math.min(positionSeconds, knownDuration)
        : positionSeconds;

    // Zero tolerance forces a precise seek on iOS; the default is infinite
    // tolerance, which lands up to ~1s before the target and makes the UI
    // position bounce backward after a skip (tolerances are ignored on Android)
    await playerInstance.seekTo(positionSeconds, 0, 0);

    // Emit the landed position now rather than waiting for the event stream
    // (it can lag seconds behind on streamed audio), and record it as the
    // floor below which late-arriving status events are dropped
    if (playerInstance) {
      const landedPosition = playerInstance.currentTime;
      seekSettleFloor = landedPosition;
      if (onProgressCallback) {
        onProgressCallback(landedPosition, playerInstance.duration);
      }
    }
    return { success: true, data: undefined };
  } catch (error) {
    pendingSeekTarget = null;
    seekSettleFloor = null;
    const message = error instanceof Error ? error.message : 'Unknown error';
    return { success: false, error: `Failed to seek: ${message}` };
  }
}

/**
 * Set playback speed (0.5x to 2x)
 */
async function setPlaybackSpeed(
  speed: PlaybackSpeed,
): Promise<ServiceResult<void>> {
  if (!playerInstance) {
    return { success: false, error: 'No episode loaded' };
  }

  try {
    // 'high' pitch correction maintains natural voice pitch at different speeds
    playerInstance.setPlaybackRate(speed, 'high');
    return { success: true, data: undefined };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return { success: false, error: `Failed to set speed: ${message}` };
  }
}

/**
 * Get current playback status
 */
async function getStatus(): Promise<ServiceResult<PlaybackStatus>> {
  if (!playerInstance) {
    return { success: false, error: 'No episode loaded' };
  }

  try {
    if (!playerInstance.isLoaded) {
      return { success: false, error: 'Audio not loaded' };
    }
    return {
      success: true,
      data: {
        positionSeconds: playerInstance.currentTime,
        durationSeconds: playerInstance.duration,
        isPlaying: playerInstance.playing,
      },
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return { success: false, error: `Failed to get status: ${message}` };
  }
}

/**
 * Get the ID of the currently loaded episode
 */
function getCurrentEpisodeId(): string | null {
  return currentEpisodeId;
}

// ============================================
// EVENT LISTENER REGISTRATION
// ============================================
/**
 * Set callback for progress updates
 * Called approximately every second during playback
 */
function setOnProgress(callback: OnProgressCallback | null): void {
  onProgressCallback = callback;
}

/**
 * Set callback for when playback ends
 * Useful for auto-advancing to next episode in queue
 */
function setOnEnd(callback: OnEndCallback | null): void {
  onEndCallback = callback;
}

/**
 * Set callback for play/pause changes the player reports, with the position
 * at that moment. Not called for the new player's first status event, nor
 * when an episode finishes (setOnEnd covers that)
 */
function setOnPlayingChange(callback: OnPlayingChangeCallback | null): void {
  onPlayingChangeCallback = callback;
}

/**
 * Set callback for playback errors
 * Fires on load failures; expo-audio does not emit status-level errors
 */
function setOnError(callback: OnErrorCallback | null): void {
  onErrorCallback = callback;
}

// ============================================
// CLEANUP
// ============================================
/**
 * Unload audio and clean up all resources
 * Call when leaving the app or no longer need audio
 */
async function cleanup(): Promise<void> {
  unloadCurrentPlayer();
  onProgressCallback = null;
  onEndCallback = null;
  onErrorCallback = null;
  onPlayingChangeCallback = null;
}

// ============================================
// EXPORTS
// ============================================
export const AudioPlayerService = {
  // Core playback
  loadEpisode,
  play,
  pause,
  stop,
  unload: unloadCurrentPlayer,
  seek,
  setPlaybackSpeed,
  skipForward,
  skipBackward,

  // Status
  getStatus,
  getCurrentEpisodeId,

  // Event listeners
  setOnProgress,
  setOnEnd,
  setOnError,
  setOnPlayingChange,

  // Cleanup
  cleanup,

  // Expose for testing
  _helpers: {
    configureAudioMode,
    unloadCurrentPlayer,
    resetAudioModeConfig: () => {
      isAudioModeConfigured = false;
    },
  },
};
