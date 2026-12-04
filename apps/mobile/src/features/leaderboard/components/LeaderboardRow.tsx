import React from 'react';
import { View, Text, StyleSheet, Image, Pressable } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { RankBadge } from './RankBadge';
import { useTheme } from '@theme';
import type { LeaderboardUser } from '@/db/repositories/supabase/ProgressionRepository';

export interface LeaderboardRowProps {
  user: LeaderboardUser;
  index: number;
  onPress?: ((user: LeaderboardUser) => void) | undefined;
}

const FALLBACK_PALETTE = [
  { bg: '#3B1F69', text: '#E9D5FF' },
  { bg: '#334155', text: '#E2E8F0' },
  { bg: '#0E7490', text: '#CFFAFE' },
  { bg: '#9A3412', text: '#FFEDD5' },
  { bg: '#581C87', text: '#F3E8FF' },
  { bg: '#1E3A8A', text: '#DBEAFE' },
  { bg: '#065F46', text: '#D1FAE5' },
];

export const LeaderboardRow = React.memo(function LeaderboardRow({
  user,
  index,
  onPress,
}: LeaderboardRowProps) {
  const { colors, isLight } = useTheme();
  const colorIndex = Math.abs(user.username.charCodeAt(0) || 0) % FALLBACK_PALETTE.length;
  const avatarTheme = FALLBACK_PALETTE[colorIndex] || FALLBACK_PALETTE[0]!;

  const handlePress = React.useCallback(() => {
    if (onPress) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      onPress(user);
    }
  }, [onPress, user]);

  const content = (
    <Pressable
      accessibilityHint="Opens leveler profile and friend options"
      accessibilityLabel={`View ${user.username}`}
      accessibilityRole="button"
      style={styles.innerPressable}
      onPress={handlePress}
    >
      {/* Rank Position Number */}
      <Text style={[styles.rankNum, isLight && { color: '#78869A' }]}>{user.rank}.</Text>

      {/* User Avatar */}
      <View style={[styles.avatarContainer, isLight && { borderColor: '#E2E6EF' }]}>
        {user.avatarUrl ? (
          <Image source={{ uri: user.avatarUrl }} style={styles.avatarImg} />
        ) : (
          <View style={[styles.avatarFallback, { backgroundColor: avatarTheme.bg }]}>
            <Text style={[styles.avatarInitials, { color: avatarTheme.text }]}>
              {user.username.charAt(0).toUpperCase()}
            </Text>
          </View>
        )}
      </View>

      {/* Username */}
      <Text
        ellipsizeMode="tail"
        numberOfLines={1}
        style={[styles.username, isLight && { color: colors.text.primary }]}
      >
        {user.username}
      </Text>

      {/* Rank Badge + Title */}
      <View style={styles.badgeContainer}>
        <RankBadge layout="horizontal" rank={user.rankInfo} size="sm" />
      </View>

      {/* Level & XP Column */}
      <View style={styles.levelXpColumn}>
        <Text style={[styles.levelText, isLight && { color: '#7138D4' }]}>Lv {user.level}</Text>
        <Text style={[styles.xpText, isLight && { color: colors.text.secondary }]}>
          {user.totalXp.toLocaleString()} XP
        </Text>
      </View>
    </Pressable>
  );

  const containerStyle = [styles.container, isLight && styles.containerLight];

  if (index < 8) {
    return (
      <Animated.View entering={FadeInDown.delay(index * 25).duration(200)} style={containerStyle}>
        {content}
      </Animated.View>
    );
  }

  return <View style={containerStyle}>{content}</View>;
});

const styles = StyleSheet.create({
  container: {
    backgroundColor: 'rgba(18, 14, 38, 0.72)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.12)',
    marginBottom: 8,
    overflow: 'hidden',
  },
  containerLight: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E6EF',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
  },
  innerPressable: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    paddingVertical: 9,
    paddingHorizontal: 12,
  },
  rankNum: {
    width: 26,
    color: '#9CA3AF',
    fontSize: 13.5,
    fontWeight: '700',
    letterSpacing: 0.5,
    flexShrink: 0,
  },
  avatarContainer: {
    width: 36,
    height: 36,
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(139, 92, 246, 0.35)',
    marginRight: 10,
    flexShrink: 0,
  },
  avatarImg: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  avatarFallback: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarInitials: {
    fontSize: 15,
    fontWeight: '800',
  },
  username: {
    flex: 1,
    minWidth: 40,
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '600',
    marginRight: 8,
  },
  badgeContainer: {
    flexShrink: 0,
    marginRight: 8,
  },
  levelXpColumn: {
    flexShrink: 0,
    alignItems: 'flex-end',
    minWidth: 50,
  },
  levelText: {
    color: '#C084FC',
    fontSize: 13,
    fontWeight: '800',
    textAlign: 'right',
  },
  xpText: {
    color: '#9CA3AF',
    fontSize: 10,
    fontWeight: '600',
    textAlign: 'right',
    marginTop: 1,
  },
});
