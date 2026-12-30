import React from 'react';
import { View, Platform } from 'react-native';
import {
  createBottomTabNavigator,
  BottomTabBarProps,
  BottomTabBar,
} from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BottomTabParamList } from './types';
import { LibraryStackNavigator } from './LibraryStackNavigator/LibraryStackNavigator';
import { DiscoverStackNavigator } from './DiscoverStackNavigator/DiscoverStackNavigator';
import { SettingsStackNavigator } from './SettingsStackNavigator/SettingsStackNavigator';
import { QueueStackNavigator } from './QueueStackNavigator/QueueStackNavigator';
import { MiniPlayer } from '../components';
import { createStyles } from './TabNavigator.styles';
import { useThemeColors, useThemedStyles } from '../hooks';

// Android 14 and lower report a 0 bottom inset under edge-to-edge (verified
// by logging: API 34 -> bottom 0, API 36 -> bottom 24), which lets the
// gesture pill clip the tab labels without a minimum clearance
const MIN_ANDROID_BOTTOM_INSET = 16;

// On Android 15+ (enforced edge-to-edge) the reported inset is real, but the
// gesture pill still hugs the labels; add breathing room to match iOS
const ANDROID_15_PLUS_EXTRA_PADDING = 8;

// The tab bar's height above the bottom safe area. React Navigation's default
// is 49 and ignores paddingTop, so the bar only gets shorter with a set height
const TAB_BAR_HEIGHT = 44;

// The bottom safe area the tab bar sits above, with the Android fixes applied.
// The tab bar's height and its bottom padding both use it, so they agree
const getTabBarBottomInset = (reportedInset: number) => {
  if (Platform.OS !== 'android') return reportedInset;
  const isAndroid15Plus = Number(Platform.Version) >= 35;
  return (
    Math.max(reportedInset, MIN_ANDROID_BOTTOM_INSET) +
    (isAndroid15Plus ? ANDROID_15_PLUS_EXTRA_PADDING : 0)
  );
};

// Custom tab bar that renders MiniPlayer above the default tab bar
const CustomTabBar = (props: BottomTabBarProps) => {
  const insets = {
    ...props.insets,
    bottom: getTabBarBottomInset(props.insets.bottom),
  };

  return (
    <View>
      <MiniPlayer />
      <BottomTabBar {...props} insets={insets} />
    </View>
  );
};

const Tab = createBottomTabNavigator<BottomTabParamList>();

// React Navigation's default is 24 (25 on iPad). One step down to match the
// smaller labels and give the screens above a little more room
const TAB_ICON_SIZE = 22;

type TabIconName = keyof typeof Ionicons.glyphMap;

interface TabIconConfig {
  focused: TabIconName;
  unfocused: TabIconName;
}

const TAB_ICONS: Record<keyof BottomTabParamList, TabIconConfig> = {
  LibraryTab: {
    focused: 'library',
    unfocused: 'library-outline',
  },
  DiscoverTab: {
    focused: 'search',
    unfocused: 'search-outline',
  },
  QueueTab: {
    focused: 'list',
    unfocused: 'list-outline',
  },
  SettingsTab: {
    focused: 'settings',
    unfocused: 'settings-outline',
  },
};

export const TabNavigator = () => {
  const colors = useThemeColors();
  const styles = useThemedStyles(createStyles);
  const safeAreaInsets = useSafeAreaInsets();
  const tabBarHeight =
    TAB_BAR_HEIGHT + getTabBarBottomInset(safeAreaInsets.bottom);
  return (
    <Tab.Navigator
      tabBar={(props) => <CustomTabBar {...props} />}
      screenOptions={({ route }) => ({
        tabBarIcon: ({ focused, color }) => {
          const iconConfig = TAB_ICONS[route.name];
          const iconName = focused ? iconConfig.focused : iconConfig.unfocused;
          return (
            <Ionicons name={iconName} size={TAB_ICON_SIZE} color={color} />
          );
        },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: [styles.tabBar, { height: tabBarHeight }],
        tabBarItemStyle: styles.tabBarItem,
        tabBarLabelStyle: styles.tabBarLabel,
        headerShown: false,
      })}
    >
      <Tab.Screen
        name='LibraryTab'
        component={LibraryStackNavigator}
        options={{ tabBarLabel: 'Library' }}
      />
      <Tab.Screen
        name='DiscoverTab'
        component={DiscoverStackNavigator}
        options={{ tabBarLabel: 'Discover' }}
      />
      <Tab.Screen
        name='QueueTab'
        component={QueueStackNavigator}
        options={{ tabBarLabel: 'Up Next' }}
      />
      <Tab.Screen
        name='SettingsTab'
        component={SettingsStackNavigator}
        options={{ tabBarLabel: 'Settings' }}
      />
    </Tab.Navigator>
  );
};

export default TabNavigator;
