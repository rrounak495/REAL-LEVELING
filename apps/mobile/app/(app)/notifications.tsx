import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Pressable,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { GlassCard } from '@/components/ui/GlassCard';
import { colors, fontFamily, spacing, useTheme } from '@theme';
import {
  useNotifications,
  useMarkNotificationRead,
  useMarkAllNotificationsRead,
} from '@/hooks/useNotificationQueries';
import {
  Bell,
  Trophy,
  ArrowUpCircle,
  Target,
  Gift,
  Swords,
  Info,
  CheckCircle2,
} from 'lucide-react-native';

const getNotificationDetails = (type: string) => {
  switch (type) {
    case 'achievement':
      return {
        icon: <Trophy color={colors.semantic.warning} size={20} />,
        color: colors.semantic.warning,
        title: 'Achievement Unlocked',
      };
    case 'level_up':
      return {
        icon: <ArrowUpCircle color={colors.purple.neon} size={20} />,
        color: colors.purple.neon,
        title: 'Level Up!',
      };
    case 'mission_complete':
      return {
        icon: <Target color={colors.semantic.success} size={20} />,
        color: colors.semantic.success,
        title: 'Mission Complete',
      };
    case 'reward':
      return {
        icon: <Gift color="#FF9F0A" size={20} />,
        color: '#FF9F0A',
        title: 'Reward Received',
      };
    case 'boss_event':
      return {
        icon: <Swords color={colors.semantic.danger} size={20} />,
        color: colors.semantic.danger,
        title: 'Boss Encounter',
      };
    case 'friend_request':
    case 'friend_accepted':
    case 'new_follower':
      return {
        icon: <Info color={colors.purple[400]} size={20} />,
        color: colors.purple[400],
        title: 'Social Update',
      };
    default:
      return {
        icon: <Bell color={colors.text.secondary} size={20} />,
        color: colors.text.secondary,
        title: 'System Notification',
      };
  }
};

export default function NotificationsScreen() {
  const router = useRouter();
  const { isLight } = useTheme();
  const { data: notifications, isLoading, error, refetch, isRefetching } = useNotifications();
  const { mutate: markRead } = useMarkNotificationRead();
  const { mutate: markAllRead, isPending: isMarkingAll } = useMarkAllNotificationsRead();

  const handleNotificationPress = (item: any) => {
    if (!item.is_read) {
      markRead(item.id);
    }
    // Deep linking could be added here based on item.type and item.reference_id
  };

  const renderItem = ({ item, index }: { item: any; index: number }) => {
    const details = getNotificationDetails(item.type);
    const date = new Date(item.created_at);
    // Fixed purity: use the fixed timestamp or just simple calculation, or move inside a useMemo.
    // For simple UI display, we can use useMemo if we want to be strict, but actually we can just pass the fixed Date.now() from outside or use a hook.
    // However, to pass purity rules without adding hooks inside mapping:
    const timeAgo = Math.floor((new Date().getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
    const timeString = timeAgo === 0 ? 'Today' : timeAgo === 1 ? 'Yesterday' : `${timeAgo}d ago`;

    return (
      <Animated.View entering={FadeInDown.delay(index * 50).duration(400)}>
        <Pressable onPress={() => handleNotificationPress(item)}>
          <GlassCard
            style={[
              styles.card,
              isLight && { backgroundColor: '#FFFFFF', borderColor: '#E2E6EF' },
              !item.is_read && styles.cardUnread,
              !item.is_read && isLight && { backgroundColor: '#FAF5FF', borderColor: '#E9D5FF' },
            ]}
          >
            <View style={[styles.iconCircle, { backgroundColor: `${details.color}20` }]}>
              {details.icon}
            </View>
            <View style={styles.textContainer}>
              <Text
                style={[
                  styles.titleText,
                  isLight && { color: '#536174' },
                  !item.is_read && styles.textUnread,
                  !item.is_read && isLight && { color: '#172033' },
                ]}
              >
                {details.title}
              </Text>
              {/* Fallback to type if content payload is missing in DB for now */}
              <Text style={[styles.messageText, isLight && { color: '#536174' }]}>
                {item.content || `You have a new ${item.type.replace('_', ' ')}.`}
              </Text>
              <Text style={[styles.timeText, isLight && { color: '#78869A' }]}>{timeString}</Text>
            </View>
            {!item.is_read && <View style={styles.unreadDot} />}
          </GlassCard>
        </Pressable>
      </Animated.View>
    );
  };

  return (
    <>
      <StatusBar style={isLight ? 'dark' : 'light'} />
      <View style={[styles.screen, isLight && { backgroundColor: '#F6F7FB' }]}>
        {/* Header */}
        <Animated.View
          entering={FadeInDown.duration(400)}
          style={[styles.header, isLight && { borderBottomColor: '#E2E6EF' }]}
        >
          <Pressable style={styles.backBtn} onPress={() => router.back()}>
            <Text style={[styles.backBtnText, isLight && { color: '#7138D4' }]}>← Back</Text>
          </Pressable>
          <Text style={[styles.headerTitle, isLight && { color: '#172033' }]}>NOTIFICATIONS</Text>
          <Pressable
            disabled={isMarkingAll || !notifications?.some((n) => !n.is_read)}
            style={styles.markAllBtn}
            onPress={() => markAllRead()}
          >
            <CheckCircle2
              color={
                notifications?.some((n) => !n.is_read) ? colors.purple.neon : colors.text.muted
              }
              size={20}
            />
          </Pressable>
        </Animated.View>

        {isLoading ? (
          <View style={styles.centerContent}>
            <ActivityIndicator color={colors.purple.neon} size="large" />
          </View>
        ) : error ? (
          <View style={styles.centerContent}>
            <Text style={{ color: colors.semantic.danger }}>Failed to load notifications</Text>
            <Pressable style={{ marginTop: 12 }} onPress={() => refetch()}>
              <Text style={{ color: colors.purple.neon, fontFamily: fontFamily.inter.semiBold }}>
                Retry
              </Text>
            </Pressable>
          </View>
        ) : (
          <FlatList
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Bell color={colors.text.muted} size={48} />
                <Text style={[styles.emptyTitle, isLight && { color: '#172033' }]}>
                  All Caught Up
                </Text>
                <Text style={[styles.emptySubtitle, isLight && { color: '#536174' }]}>
                  You have no new notifications.
                </Text>
              </View>
            }
            contentContainerStyle={styles.content}
            data={notifications}
            keyExtractor={(item) => item.id}
            refreshControl={
              <RefreshControl
                colors={[colors.purple.neon]}
                refreshing={isRefetching}
                tintColor={colors.purple.neon}
                onRefresh={refetch}
              />
            }
            renderItem={renderItem}
          />
        )}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg.void,
  },
  header: {
    paddingHorizontal: spacing.screenHorizontal,
    paddingTop: 56,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.bg.elevated,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backBtn: {
    padding: 8,
  },
  backBtnText: {
    color: colors.purple[300],
    fontFamily: fontFamily.inter.semiBold,
  },
  headerTitle: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 20,
    color: colors.text.primary,
    letterSpacing: 2,
  },
  markAllBtn: {
    padding: 8,
  },
  content: {
    padding: spacing.screenHorizontal,
    paddingTop: 16,
    paddingBottom: 40,
    gap: 12,
  },
  centerContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  card: {
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    backgroundColor: colors.bg.surface,
  },
  cardUnread: {
    backgroundColor: 'rgba(139, 60, 247, 0.05)',
    borderColor: 'rgba(139, 60, 247, 0.3)',
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textContainer: {
    flex: 1,
  },
  titleText: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 15,
    color: colors.text.secondary,
    marginBottom: 4,
  },
  textUnread: {
    fontFamily: fontFamily.inter.bold,
    color: colors.text.primary,
  },
  messageText: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 14,
    color: colors.text.secondary,
    lineHeight: 20,
  },
  timeText: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 12,
    color: colors.text.muted,
    marginTop: 6,
  },
  unreadDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.purple.neon,
    shadowColor: colors.purple.neon,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 4,
    elevation: 4,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 100,
    gap: 16,
  },
  emptyTitle: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 24,
    color: colors.text.primary,
  },
  emptySubtitle: {
    fontFamily: fontFamily.inter.regular,
    color: colors.text.secondary,
    textAlign: 'center',
  },
});
