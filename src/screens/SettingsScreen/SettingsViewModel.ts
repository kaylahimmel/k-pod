import { useCallback, useMemo } from 'react';
import { Alert } from 'react-native';
import {
  stopPlaybackForSignOut,
  useIsDarkMode,
  useSettingsStore,
  useToast,
} from '../../hooks';
import { podcastStore } from '../../stores';
import { authStore } from '../../stores/authStore';
import { historyStore } from '../../stores/historyStore';
import {
  AuthService,
  CloudSyncService,
  unregisterBackgroundRefresh,
} from '../../services';
import { ACCOUNTS_ENABLED } from '../../config/features';
import { formatAccount, getListeningStats } from './SettingsPresenter';
import { SettingsViewModelReturn } from './Settings.types';

/**
 * ViewModel hook for the Settings screen
 * Manages settings state and provides handlers for user interactions
 */
export const useSettingsViewModel = (): SettingsViewModelReturn => {
  // Store access
  const { settings, updateSetting, resetSettings } = useSettingsStore();
  const toast = useToast();
  // The current look, whether it came from the phone or from this switch
  const isDarkMode = useIsDarkMode();

  // Account row and stats row. Each selector reads only the field it needs,
  // so a feed refresh (which rewrites every podcast's episodes) doesn't
  // re-render this tab unless the number of subscriptions changes
  const user = authStore((state) => state.user);
  const history = historyStore((state) => state.history);
  const podcastCount = podcastStore((state) => state.podcasts.length);
  const account = useMemo(() => formatAccount(user), [user]);
  const listeningStats = useMemo(
    () => getListeningStats(history, podcastCount),
    [history, podcastCount],
  );

  /**
   * Toggles the download on WiFi only setting
   */
  const handleToggleDownloadOnWiFi = useCallback(() => {
    updateSetting('downloadOnWiFi', !settings.downloadOnWiFi);
  }, [settings.downloadOnWiFi, updateSetting]);

  /**
   * Flips the look and saves the choice. Saving 'light' or 'dark' (never
   * 'system') means the app stops following the phone until the user taps
   * Reset All Settings, which puts the preference back to 'system'
   */
  const handleToggleDarkMode = useCallback(() => {
    updateSetting('themePreference', isDarkMode ? 'light' : 'dark');
  }, [isDarkMode, updateSetting]);

  /**
   * Resets all settings to defaults with confirmation
   */
  const handleResetSettings = useCallback(() => {
    Alert.alert(
      'Reset Settings',
      'Are you sure you want to reset all settings to their defaults?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: () => {
            resetSettings();
            // Defaults turn notifications off, so stop the background task
            // too instead of leaving the OS waking the app for nothing
            unregisterBackgroundRefresh().catch(() => {});
            toast.showToast('Settings reset to defaults');
          },
        },
      ],
    );
  }, [resetSettings, toast]);

  /**
   * Signs out after a confirmation. RootNavigator's onAuthStateChanged
   * listener updates authStore, which switches the app to the sign-in screens.
   *
   * The order matters: stop playback first, so its final position is saved
   * and nothing keeps writing positions behind the sign-in screen; then
   * upload, while the sign-in token still works; then sign out
   */
  const handleSignOutPress = useCallback(() => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => {
          await stopPlaybackForSignOut();
          await CloudSyncService.uploadBeforeSignOut();
          await AuthService.signOut();
        },
      },
    ]);
  }, []);

  return {
    downloadOnWiFi: settings.downloadOnWiFi,
    isDarkMode,
    // The account header, Change Password and Sign Out rows only show
    // while accounts are switched on (config/features.ts)
    showAccount: ACCOUNTS_ENABLED,
    account,
    listeningStats,
    toast,
    handleToggleDownloadOnWiFi,
    handleToggleDarkMode,
    handleResetSettings,
    handleSignOutPress,
  };
};

export type SettingsViewModel = ReturnType<typeof useSettingsViewModel>;
