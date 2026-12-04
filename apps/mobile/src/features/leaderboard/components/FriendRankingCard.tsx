import React from 'react';
import { View, Text, StyleSheet, Image, Pressable } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { getXpRequiredForNextLevel } from '@/store/progression.store';
import type { LeaderboardUser } from '@/db/repositories/supabase/ProgressionRepository';
import { RankBadge } from './RankBadge';
import { RankEngine } from '@/features/progression/engines/RankEngine';

export interface FriendRankingCardProps {
  friend: LeaderboardUser;
  index: number;
  isOnline?: boolean;
  lastActiveText?: string;
  onPress?: () => void;
}

const CARD_THEMES = [
  { border: '#F59E0B', glow: 'rgba(245, 158, 11, 0.45)' }, // Gold/Amber (Vikram)
  { border: '#38BDF8', glow: 'rgba(56, 189, 248, 0.4)' }, // Cyan/Blue (Meera)
  { border: '#EF4444', glow: 'rgba(239, 68, 68, 0.4)' }, // Red/Coral (Aditya)
  { border: '#2DD4BF', glow: 'rgba(45, 212, 191, 0.4)' }, // Teal (Fatima)
  { border: '#818CF8', glow: 'rgba(129, 140, 248, 0.4)' }, // Indigo/Purple (Wei)
];

const MONOGRAM_COLORS = [
  { bg: '#3B1F69', text: '#E9D5FF' },
  { bg: '#334155', text: '#E2E8F0' },
  { bg: '#0E7490', text: '#CFFAFE' },
  { bg: '#9A3412', text: '#FFEDD5' },
  { bg: '#581C87', text: '#F3E8FF' },
];

export function FriendRankingCard({
  friend,
  index,
  isOnline = index % 2 === 0,
  lastActiveText = index % 2 === 0 ? 'Online' : `${((index * 2) % 6) + 1}h ago`,
  onPress,
}: FriendRankingCardProps) {
  const theme = CARD_THEMES[index % CARD_THEMES.length] || CARD_THEMES[0]!;
  const monogram = MONOGRAM_COLORS[index % MONOGRAM_COLORS.length] || MONOGRAM_COLORS[0]!;

  const nextLevelXp = getXpRequiredForNextLevel(friend.level);
  const progressPercent =
    nextLevelXp > 0 ? Math.min(100, Math.max(4, (friend.totalXp / nextLevelXp) * 100)) : 100;

  return (
    <Animated.View entering={FadeInDown.delay(Math.min(index * 35, 300)).duration(250)}>
      <Pressable
        accessibilityRole="button"
        style={[
          styles.card,
          {
            borderColor: theme.border,
            shadowColor: theme.glow,
          },
        ]}
        onPress={onPress}
      >
        {/* 1. Avatar with Glow Ring & Status Dot */}
        <View style={[styles.avatarRing, { borderColor: theme.border }]}>
          {friend.avatarUrl ? (
            <Image source={{ uri: friend.avatarUrl }} style={styles.avatarImg} />
          ) : (
            <View style={[styles.avatarFallback, { backgroundColor: monogram.bg }]}>
              <Text style={[styles.avatarInitials, { color: monogram.text }]}>
                {friend.username.charAt(0).toUpperCase()}
              </Text>
            </View>
          )}

          {/* Status Indicator Dot */}
          <View style={[styles.statusDot, { backgroundColor: isOnline ? '#10B981' : '#EF4444' }]} />
        </View>

        {/* 2. Rank Crest Badge */}
        <View style={styles.badgeColumn}>
          <RankBadge
            layout="vertical"
            rank={friend.rankInfo || RankEngine.getRankByLevel(friend.level)}
            size="sm"
          />
        </View>

        {/* 3. Details Column */}
        <View style={styles.detailsColumn}>
          {/* Top Line: Username & Online/Offline Text */}
          <View style={styles.nameStatusRow}>
            <Text numberOfLines={1} style={styles.friendName}>
              {friend.username}
            </Text>
            <View style={styles.statusTextRow}>
              <View
                style={[
                  styles.statusMiniDot,
                  { backgroundColor: isOnline ? '#34D399' : '#EF4444' },
                ]}
              />
              <Text style={isOnline ? styles.onlineText : styles.offlineText}>
                {isOnline ? 'Online' : `Offline · ${lastActiveText}`}
              </Text>
            </View>
          </View>

          {/* Middle Line: UNSTARTED · Lvl 41 */}
          <Text style={styles.rankLevelText}>
            {friend.rankInfo?.title || 'UNSTARTED'} · Lvl {friend.level}
          </Text>

          {/* Bottom Line: XP Bar + Readout */}
          <View style={styles.xpRow}>
            <View style={styles.xpBarTrack}>
              <LinearGradient
                colors={['#8B5CF6', '#D946EF']}
                end={{ x: 1, y: 0.5 }}
                start={{ x: 0, y: 0.5 }}
                style={[styles.xpBarFill, { width: `${progressPercent}%` }]}
              />
            </View>
            <Text style={styles.xpCounterText}>
              {friend.totalXp.toLocaleString()} /{' '}
              {nextLevelXp > 0 ? nextLevelXp.toLocaleString() : 'MAX'} XP
            </Text>
          </View>
        </View>

        {/* 4. Right Chevron */}
        <Text style={styles.chevron}>›</Text>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#110928',
    borderRadius: 18,
    borderWidth: 1.5,
    paddingVertical: 12,
    paddingHorizontal: 12,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 6,
  },
  avatarRing: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 2,
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarImg: {
    width: '100%',
    height: '100%',
    borderRadius: 24,
    resizeMode: 'cover',
  },
  avatarFallback: {
    width: '100%',
    height: '100%',
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarInitials: {
    fontSize: 18,
    fontWeight: '800',
  },
  statusDot: {
    position: 'absolute',
    bottom: -1,
    right: -1,
    width: 13,
    height: 13,
    borderRadius: 6.5,
    borderWidth: 2,
    borderColor: '#110928',
  },
  badgeColumn: {
    marginLeft: 10,
    alignItems: 'center',
    width: 44,
    flexShrink: 0,
  },
  detailsColumn: {
    flex: 1,
    marginLeft: 10,
    justifyContent: 'center',
  },
  nameStatusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  friendName: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '700',
    flex: 1,
    marginRight: 6,
  },
  statusTextRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statusMiniDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  onlineText: {
    color: '#34D399',
    fontSize: 11,
    fontWeight: '600',
  },
  offlineText: {
    color: '#9CA3AF',
    fontSize: 10.5,
    fontWeight: '500',
  },
  rankLevelText: {
    color: '#C084FC',
    fontSize: 12,
    fontWeight: '700',
    marginTop: 2,
  },
  xpRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 5,
  },
  xpBarTrack: {
    height: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderRadius: 2.5,
    width: 85,
    overflow: 'hidden',
  },
  xpBarFill: {
    height: '100%',
    borderRadius: 2.5,
  },
  xpCounterText: {
    color: '#CBD5E1',
    fontSize: 10,
    fontWeight: '600',
    marginLeft: 8,
  },
  chevron: {
    color: '#C084FC',
    fontSize: 22,
    fontWeight: '600',
    marginLeft: 6,
    marginRight: 2,
    lineHeight: 24,
  },
});
