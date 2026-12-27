import React, { useCallback, useEffect, useState } from 'react';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { RootNavigator } from './src/navigation/RootNavigator';
import { getNavigationTheme } from './src/navigation/navigationTheme';
import { RefreshService } from './src/services';
import { useAppearancePreference, useIsDarkMode } from './src/hooks';
import { AnimatedSplash } from './src/components';
import { authStore } from './src/stores/authStore';
import { ACCOUNTS_ENABLED } from './src/config/features';

// Keep the native splash up until AnimatedSplash has drawn its moving copy
// on top of it. Called at module scope so it runs before the first render
SplashScreen.preventAutoHideAsync();

export default function App() {
  // Applies the in-app Dark Mode choice (or the phone's setting) app-wide
  useAppearancePreference();
  const navigationTheme = getNavigationTheme(useIsDarkMode());

  // The app is ready once sign-in has been checked (RootNavigator then knows
  // which screens to show). With accounts off there's nothing to wait for
  const isAuthLoading = authStore((state) => state.isLoading);
  const isAppReady = !ACCOUNTS_ENABLED || !isAuthLoading;
  const [isSplashVisible, setIsSplashVisible] = useState(true);
  const hideSplash = useCallback(() => setIsSplashVisible(false), []);

  // Start automatic foreground refresh when app mounts
  useEffect(() => {
    RefreshService.startForegroundRefresh();
    return () => {
      RefreshService.stopForegroundRefresh();
    };
  }, []);

  return (
    <GestureHandlerRootView style={styles.container}>
      <SafeAreaProvider>
        <NavigationContainer theme={navigationTheme}>
          <RootNavigator />
          <StatusBar style='auto' />
        </NavigationContainer>
        {isSplashVisible ? (
          <AnimatedSplash isAppReady={isAppReady} onFinish={hideSplash} />
        ) : null}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
