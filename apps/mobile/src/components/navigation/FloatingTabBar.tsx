/* eslint-disable react-hooks/immutability */
/**
 * src/components/navigation/FloatingTabBar.tsx
 *
 * Premium floating glass tab bar for the Real Leveling Fitness RPG.
 * Dynamic theme adaptation for Dark and Light modes.
 */
import React, { useState, useEffect } from 'react';
import { View, Text, Pressable, StyleSheet, Platform, Keyboard } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';

import Animated, {
  useAnimatedStyle,
  withSpring,
  useSharedValue,
  withSequence,
} from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import { Home, ClipboardList, Brain, Trophy, User } from 'lucide-react-native';
import { useTheme, fontFamily } from '@theme';

const TAB_CONFIG: Record<string, { icon: any; key: string; defaultLabel: string }> = {
  index: { icon: Home, key: 'tabs.home', defaultLabel: 'Home' },
  tasks: { icon: ClipboardList, key: 'tabs.tasks', defaultLabel: 'Tasks' },
  feed: { icon: Brain, key: 'tabs.ai_coach', defaultLabel: 'Coach' },
  ranks: { icon: Trophy, key: 'tabs.ranks', defaultLabel: 'Ranks' },
  profile: { icon: User, key: 'tabs.profile', defaultLabel: 'Profile' },
};

function TabItem({
  routeName,
  // eslint-disable-next-line unused-imports/no-unused-vars
  routeKey,
  isFocused,
  onPress,
  onLongPress,
}: {
  routeName: string;
  routeKey: string;
  isFocused: boolean;
  onPress: () => void;
  onLongPress: () => void;
}) {
  const { colors, isLight } = useTheme();
  const { t } = useTranslation();
  const config = TAB_CONFIG[routeName] || { icon: Home, key: '', defaultLabel: routeName };
  const label = config.key ? t(config.key, config.defaultLabel) : config.defaultLabel;
  const scale = useSharedValue(1);
  const dotOpacity = useSharedValue(isFocused ? 1 : 0);
  const dotScale = useSharedValue(isFocused ? 1 : 0);
  const IconComponent = config.icon;

  useEffect(() => {
    dotOpacity.value = withSpring(isFocused ? 1 : 0, { damping: 15, stiffness: 200 });
    dotScale.value = withSpring(isFocused ? 1 : 0, { damping: 12, stiffness: 180 });
  }, [isFocused, dotOpacity, dotScale]);

  const iconAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const dotAnimStyle = useAnimatedStyle(() => ({
    opacity: dotOpacity.value,
    transform: [{ scale: dotScale.value }],
  }));

  const handlePress = () => {
    scale.value = withSequence(withSpring(0.85, { damping: 10 }), withSpring(1, { damping: 8 }));
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onPress();
  };

  const activeColor = isLight ? colors.purple[600] : '#E879F9';
  const inactiveIconColor = isLight ? '#64748B' : '#FFFFFF';
  const inactiveLabelColor = isLight ? '#94A3B8' : '#94A3B8';

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: isFocused }}
      style={styles.tabItem}
      onLongPress={onLongPress}
      onPress={handlePress}
    >
      <Animated.View style={iconAnimStyle}>
        <View style={styles.tabIconContainer}>
          <IconComponent color={isFocused ? activeColor : inactiveIconColor} size={22} />
        </View>
      </Animated.View>
      <Text
        style={[
          styles.tabLabel,
          {
            color: isFocused ? activeColor : inactiveLabelColor,
          },
        ]}
      >
        {label}
      </Text>
      <Animated.View style={[styles.activeDot, { backgroundColor: activeColor }, dotAnimStyle]} />
    </Pressable>
  );
}

export function useBottomTabBarPadding() {
  const insets = useSafeAreaInsets();
  return 72 + (Platform.OS === 'android' ? 12 : 24) + insets.bottom + 16;
}

export function FloatingTabBar({ state, navigation }: any) {
  const insets = useSafeAreaInsets();
  const { isLight } = useTheme();
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);

  useEffect(() => {
    const showSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      () => setIsKeyboardVisible(true),
    );
    const hideSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => setIsKeyboardVisible(false),
    );
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  if (isKeyboardVisible) {
    return null;
  }

  const dynamicPaddingBottom = (Platform.OS === 'android' ? 12 : 24) + insets.bottom;

  return (
    <View style={[styles.container, { paddingBottom: dynamicPaddingBottom }]}>
      <View
        style={[
          styles.bar,
          {
            backgroundColor: isLight ? 'rgba(255, 255, 255, 0.96)' : 'rgba(16, 16, 21, 0.95)',
            borderColor: isLight ? 'rgba(168, 85, 247, 0.25)' : 'rgba(168, 85, 247, 0.3)',
            shadowColor: isLight ? 'rgba(139, 92, 246, 0.25)' : '#A855F7',
          },
        ]}
      >
        {state.routes.map((route: any, index: number) => {
          const isFocused = state.index === index;

          const onPress = () => {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });

            if (!isFocused && !event.defaultPrevented) {
              navigation.navigate(route.name);
            }
          };

          const onLongPress = () => {
            navigation.emit({
              type: 'tabLongPress',
              target: route.key,
            });
          };

          return (
            <TabItem
              key={route.key}
              isFocused={isFocused}
              routeKey={route.key}
              routeName={route.name}
              onLongPress={onLongPress}
              onPress={onPress}
            />
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 24,
    pointerEvents: 'box-none',
  },
  bar: {
    flexDirection: 'row',
    borderRadius: 36,
    borderWidth: 1,
    height: 72,
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 8,
    ...Platform.select({
      ios: {
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.2,
        shadowRadius: 20,
      },
      android: {
        elevation: 12,
      },
    }),
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    height: '100%',
    position: 'relative',
  },
  tabIconContainer: {
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  tabLabel: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 10,
    letterSpacing: 0.5,
    includeFontPadding: false,
  },
  activeDot: {
    position: 'absolute',
    bottom: 8,
    width: 4,
    height: 4,
    borderRadius: 2,
  },
});
