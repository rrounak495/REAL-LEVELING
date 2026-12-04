import React, { memo } from 'react';
import { View, Pressable, Text, StyleSheet } from 'react-native';
import { Bell, Settings } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useUnreadNotificationCount } from '@/hooks/useNotificationQueries';
import { fontFamily, useAppTheme } from '@/theme';

export const HeaderActions = memo(function HeaderActions() {
  const router = useRouter();
  const { data: unreadCount = 0 } = useUnreadNotificationCount();
  const { colors: themeColors, isLight } = useAppTheme();

  return (
    <View style={styles.container}>
      <Pressable
        accessibilityLabel="Notifications"
        style={[
          styles.iconBtn,
          {
            backgroundColor: themeColors.bg.elevated,
            borderColor: isLight ? themeColors.border.subtle : 'rgba(255,255,255,0.07)',
          },
        ]}
        onPress={() => router.push('/(app)/notifications')}
      >
        <Bell color={themeColors.text.primary} size={20} />
        {unreadCount > 0 && (
          <View style={[styles.badge, { backgroundColor: themeColors.semantic.danger }]}>
            <Text style={styles.badgeText}>{unreadCount > 99 ? '99+' : unreadCount}</Text>
          </View>
        )}
      </Pressable>

      <Pressable
        accessibilityLabel="Settings"
        style={[
          styles.iconBtn,
          {
            backgroundColor: themeColors.bg.elevated,
            borderColor: isLight ? themeColors.border.subtle : 'rgba(255,255,255,0.07)',
          },
        ]}
        onPress={() => router.push('/(app)/(tabs)/profile')}
      >
        <Settings color={themeColors.text.primary} size={20} />
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flexDirection: 'column',
    alignItems: 'center',
    gap: 8,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  badgeText: {
    color: '#FFF',
    fontSize: 10,
    fontFamily: fontFamily.inter.bold,
  },
});
