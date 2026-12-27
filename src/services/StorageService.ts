import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS } from '../constants';
import {
  playbackPositionStore,
  waitForPlaybackPositions,
} from '../stores/playbackPositionStore';

// Note: queue, podcast, and settings persistence is owned by the zustand
// `persist` middleware (see src/stores) - do NOT add StorageService
// functions for those keys, they would corrupt the persisted envelopes

/**
 * Save any JSON-serializable data to storage
 * Storage failures are logged but never rethrown: callers fire-and-forget
 * these (e.g. position saves on the progress tick), so a rethrow would
 * become an unhandled promise rejection
 * @param key - Storage key
 * @param data - Data to save (will be JSON stringified)
 */
async function saveData<T>(key: string, data: T): Promise<void> {
  try {
    const jsonString = JSON.stringify(data);
    await AsyncStorage.setItem(key, jsonString);
  } catch (error) {
    console.error(`Error saving data for key "${key}":`, error);
  }
}

/**
 * Load data from storage
 * @param key - Storage key
 * @returns Parsed data, or null if not found or on storage failure
 */
async function loadData<T>(key: string): Promise<T | null> {
  try {
    const jsonString = await AsyncStorage.getItem(key);
    if (jsonString === null) {
      return null;
    }
    return JSON.parse(jsonString) as T;
  } catch (error) {
    console.error(`Error loading data for key "${key}":`, error);
    return null;
  }
}

/**
 * Remove data from storage
 * Failures are logged but never rethrown (see saveData)
 * @param key - Storage key
 */
async function removeData(key: string): Promise<void> {
  try {
    await AsyncStorage.removeItem(key);
  } catch (error) {
    console.error(`Error removing data for key "${key}":`, error);
  }
}

/**
 * Playback positions live in playbackPositionStore (one persisted store, so
 * cloud sync can upload them). These three keep their old signatures so the
 * playback controller didn't have to change
 */
async function savePlaybackPosition(
  episodeId: string,
  position: number,
): Promise<void> {
  await waitForPlaybackPositions();
  playbackPositionStore.getState().setPosition(episodeId, position);
}

async function loadPlaybackPosition(episodeId: string): Promise<number> {
  await waitForPlaybackPositions();
  const saved = playbackPositionStore.getState().positions[episodeId];
  if (saved) return saved.seconds;
  // Saved before positions moved into the store: read the old key once and
  // move it over, so it also syncs from now on
  const legacyKey = `${STORAGE_KEYS.PLAYBACK_POSITION_PREFIX}${episodeId}`;
  const legacy = await loadData<number>(legacyKey);
  if (legacy === null) return 0;
  playbackPositionStore.getState().setPosition(episodeId, legacy);
  await removeData(legacyKey);
  return legacy;
}

async function removePlaybackPosition(episodeId: string): Promise<void> {
  await waitForPlaybackPositions();
  playbackPositionStore.getState().clearPosition(episodeId);
  await removeData(`${STORAGE_KEYS.PLAYBACK_POSITION_PREFIX}${episodeId}`);
}

/**
 * Clear all app data from storage
 * Useful for logout or reset functionality
 */
async function clearAllData(): Promise<void> {
  const keys = await AsyncStorage.getAllKeys();
  const appKeys = keys.filter((key) => key.startsWith('@k-pod/'));
  await AsyncStorage.multiRemove(appKeys);
  // Positions are also held in memory by their store
  playbackPositionStore.setState({ positions: {} });
}

export const StorageService = {
  saveData,
  loadData,
  removeData,
  savePlaybackPosition,
  loadPlaybackPosition,
  removePlaybackPosition,
  clearAllData,
  STORAGE_KEYS,
};
