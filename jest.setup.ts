import '@testing-library/react-native/build/matchers/extend-expect';
import 'react-native-gesture-handler/jestSetup';

// Mock @expo/vector-icons to prevent async font loading warnings in tests
jest.mock('@expo/vector-icons', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return {
    Ionicons: ({ name, ...props }: { name: string }) =>
      React.createElement(Text, props, name),
  };
});

// Reanimated's official Jest setup (paired with its resolver in jest.config.js).
// The old `react-native-reanimated/mock` stopped working in Reanimated 4.7
// because it now loads react-native-worklets' native module.
require('react-native-reanimated').setUpTests();

// Gesture Handler 3 hands its gestures to Reanimated's UI-thread runtime on
// startup. Reanimated's Jest resolver (jest.config.js) swaps in the web build
// of Worklets, which has no UI runtime and throws when asked for one, so use
// Gesture Handler's own web no-op for that hand-off. There's no UI thread in
// Jest anyway.
jest.mock(
  './node_modules/react-native-gesture-handler/lib/module/handlers/gestures/installUIRuntimeBindings',
  () => ({ installUIRuntimeBindings: () => {} }),
);

// Mock react-native-draggable-flatlist
jest.mock('react-native-draggable-flatlist', () => {
  const React = require('react');
  const { FlatList, View } = require('react-native');

  const ScaleDecorator = ({ children }: { children: React.ReactNode }) =>
    React.createElement(View, null, children);

  const OpacityDecorator = ({ children }: { children: React.ReactNode }) =>
    React.createElement(View, null, children);

  const DraggableFlatList = ({
    data,
    renderItem,
    keyExtractor,
    ...props
  }: any) =>
    React.createElement(FlatList, {
      data,
      renderItem: ({ item, index }: any) =>
        renderItem({ item, index, drag: jest.fn(), isActive: false }),
      keyExtractor,
      ...props,
    });

  return {
    __esModule: true,
    default: DraggableFlatList,
    ScaleDecorator,
    OpacityDecorator,
  };
});

// Mock useToast hook to avoid Animated API issues in tests
jest.mock('./src/hooks/useToast', () => ({
  useToast: () => ({
    message: '',
    visible: false,
    translateY: { setValue: jest.fn() },
    opacity: { setValue: jest.fn() },
    showToast: jest.fn(),
    dismissToast: jest.fn(),
  }),
}));

// Mock AsyncStorage for persist middleware
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(() => Promise.resolve(null)),
    setItem: jest.fn(() => Promise.resolve()),
    removeItem: jest.fn(() => Promise.resolve()),
    clear: jest.fn(() => Promise.resolve()),
    getAllKeys: jest.fn(() => Promise.resolve([])),
    multiGet: jest.fn(() => Promise.resolve([])),
    multiSet: jest.fn(() => Promise.resolve()),
    multiRemove: jest.fn(() => Promise.resolve()),
  },
}));

// Mock Firebase config and auth to prevent real Firebase initialization in tests
jest.mock('./src/config/firebase', () => ({
  auth: { currentUser: null },
}));

jest.mock('firebase/auth', () => ({
  createUserWithEmailAndPassword: jest.fn(),
  signInWithEmailAndPassword: jest.fn(),
  signOut: jest.fn(),
  updatePassword: jest.fn(),
  reauthenticateWithCredential: jest.fn(),
  EmailAuthProvider: { credential: jest.fn() },
  sendPasswordResetEmail: jest.fn(),
  onAuthStateChanged: jest.fn(() => jest.fn()),
  initializeAuth: jest.fn(),
  getReactNativePersistence: jest.fn(),
}));

jest.mock('firebase/app', () => ({
  initializeApp: jest.fn(),
}));

// Mock safe area insets with the library's official jest mock (insets of 0;
// tests can override via useSafeAreaInsets.mockReturnValue)
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);

// Mock AudioPlayerService to avoid expo-audio native module requirements
jest.mock('./src/services/AudioPlayerService', () => ({
  AudioPlayerService: {
    loadEpisode: jest.fn().mockResolvedValue({ success: true }),
    play: jest.fn().mockResolvedValue({ success: true }),
    pause: jest.fn().mockResolvedValue({ success: true }),
    stop: jest.fn().mockResolvedValue({ success: true }),
    unload: jest.fn(),
    seek: jest.fn().mockResolvedValue({ success: true }),
    setPlaybackSpeed: jest.fn().mockResolvedValue({ success: true }),
    skipForward: jest.fn().mockResolvedValue({ success: true }),
    skipBackward: jest.fn().mockResolvedValue({ success: true }),
    getStatus: jest.fn().mockResolvedValue({
      success: true,
      data: { positionSeconds: 0, durationSeconds: 0, isPlaying: false },
    }),
    getCurrentEpisodeId: jest.fn().mockReturnValue(null),
    setOnProgress: jest.fn(),
    setOnEnd: jest.fn(),
    setOnError: jest.fn(),
    cleanup: jest.fn().mockResolvedValue(undefined),
  },
}));

// Mock expo-notifications native module (NotificationService)
jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn().mockResolvedValue(null),
  getPermissionsAsync: jest.fn().mockResolvedValue({ granted: false }),
  requestPermissionsAsync: jest.fn().mockResolvedValue({ granted: true }),
  scheduleNotificationAsync: jest.fn().mockResolvedValue('notification-id'),
  AndroidImportance: { DEFAULT: 3 },
}));

// Mock expo-background-task native module (BackgroundRefreshTask).
// Enum values mirror the real module's.
jest.mock('expo-background-task', () => ({
  getStatusAsync: jest.fn().mockResolvedValue(2),
  registerTaskAsync: jest.fn().mockResolvedValue(undefined),
  unregisterTaskAsync: jest.fn().mockResolvedValue(undefined),
  BackgroundTaskStatus: { Restricted: 1, Available: 2 },
  BackgroundTaskResult: { Success: 1, Failed: 2 },
}));

// Mock expo-task-manager native module (BackgroundRefreshTask)
jest.mock('expo-task-manager', () => ({
  defineTask: jest.fn(),
  isTaskRegisteredAsync: jest.fn().mockResolvedValue(false),
}));
