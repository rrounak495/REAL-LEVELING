import React from 'react';
import { View, Text, StyleSheet, Image } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { RankBadge } from './RankBadge';
import { useTheme } from '@theme';
import { RankEngine } from '@/features/progression/engines/RankEngine';
import { LevelEngine } from '@/features/progression/engines/LevelEngine';
import { getXpRequiredForNextLevel } from '@/store/progression.store';
import type { LeaderboardUser } from '@/db/repositories/supabase/ProgressionRepository';

export interface CurrentUserRankCardProps {
  user: LeaderboardUser | null;
  fallbackUsername?: string;
  fallbackAvatar?: string | null;
  currentLevel?: number;
  totalXp?: number;
}

export const CurrentUserRankCard = React.memo(function CurrentUserRankCard({
  user,
  fallbackUsername = 'You',
  fallbackAvatar = null,
  currentLevel = 1,
  totalXp = 0,
}: CurrentUserRankCardProps) {
  const { isLight } = useTheme();
  const effectiveLevel = user?.level ?? currentLevel;
  const effectiveXp = user?.totalXp ?? totalXp;
  const effectiveUsername = user?.username || fallbackUsername;
  const effectiveAvatar = user?.avatarUrl ?? fallbackAvatar;
  const rankNumber = user?.rank ? `#${user.rank}` : '--';
  const rankInfo = user?.rankInfo || RankEngine.getRankByLevel(effectiveLevel);

  const nextLevelXp = getXpRequiredForNextLevel(effectiveLevel);
  const progressRatio = LevelEngine.calculateProgressPercentage(effectiveXp, effectiveLevel);
  const progressPercent = Math.min(100, Math.max(4, Math.round(progressRatio * 100)));

  return (
    <View
      style={[
        styles.cardContainer,
        isLight && {
          backgroundColor: '#FFFFFF',
          borderColor: '#7138D4',
          shadowColor: 'rgba(0,0,0,0.06)',
        },
      ]}
    >
      {/* 1. User Avatar */}
      <View style={styles.avatarWrapper}>
        {effectiveAvatar ? (
          <Image source={{ uri: effectiveAvatar }} style={styles.avatarImg} />
        ) : (
          <View style={styles.avatarFallback}>
            <Text style={styles.avatarInitials}>{effectiveUsername.charAt(0).toUpperCase()}</Text>
          </View>
        )}
      </View>

      {/* 2. Rank Section */}
      <View style={styles.rankBox}>
        <View style={styles.yourRankTagRow}>
          <Text style={styles.crownIcon}>👑</Text>
          <Text style={[styles.yourRankTagText, isLight && { color: '#B45309' }]}>YOUR RANK</Text>
        </View>
        <Text
          style={[
            styles.rankNumberText,
            isLight && { color: '#7138D4', textShadowColor: 'transparent' },
          ]}
        >
          {rankNumber}
        </Text>
      </View>

      {/* 3. Thin Vertical Divider */}
      <View style={[styles.divider, isLight && { backgroundColor: '#E2E6EF' }]} />

      {/* 4. Rank Badge & Title (Matching Reference Image 2) */}
      <View style={styles.badgeColumn}>
        <RankBadge layout="vertical" rank={rankInfo} size="sm" />
      </View>

      {/* 5. XP Progress Bar & Readout */}
      <View style={styles.progressColumn}>
        <View style={[styles.progressBarTrack, isLight && { backgroundColor: '#E2E6EF' }]}>
          <LinearGradient
            colors={['#8B5CF6', '#D946EF']}
            end={{ x: 1, y: 0.5 }}
            start={{ x: 0, y: 0.5 }}
            style={[styles.progressBarFill, { width: `${progressPercent}%` }]}
          />
        </View>
        <Text numberOfLines={1} style={[styles.xpText, isLight && { color: '#536174' }]}>
          {effectiveXp.toLocaleString()} / {nextLevelXp > 0 ? nextLevelXp.toLocaleString() : 'MAX'}{' '}
          XP
        </Text>
      </View>

      {/* 6. Right Chevron */}
      <Text style={[styles.chevron, isLight && { color: '#7138D4' }]}>›</Text>
    </View>
  );
});

const styles = StyleSheet.create({
  cardContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0D0721',
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#8B5CF6',
    paddingVertical: 8,
    paddingHorizontal: 10,
    shadowColor: '#8B5CF6',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.55,
    shadowRadius: 12,
    elevation: 8,
    height: 58,
  },
  avatarWrapper: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 2,
    borderColor: '#C084FC',
    overflow: 'hidden',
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
    backgroundColor: '#26164A',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarInitials: {
    color: '#F5D0FE',
    fontSize: 16,
    fontWeight: '800',
  },
  rankBox: {
    marginLeft: 8,
    justifyContent: 'center',
    flexShrink: 0,
  },
  yourRankTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  crownIcon: {
    fontSize: 9,
  },
  yourRankTagText: {
    color: '#FDE047',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  rankNumberText: {
    color: '#C084FC',
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 0.5,
    marginTop: -2,
    textShadowColor: 'rgba(192, 132, 252, 0.5)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 6,
  },
  divider: {
    width: 1,
    height: 28,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    marginHorizontal: 8,
    flexShrink: 0,
  },
  badgeColumn: {
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 8,
    flexShrink: 0,
  },
  progressColumn: {
    flex: 1,
    marginLeft: 6,
    justifyContent: 'center',
    minWidth: 70,
  },
  progressBarTrack: {
    height: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderRadius: 2.5,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 2.5,
  },
  xpText: {
    color: '#D1D5DB',
    fontSize: 9,
    fontWeight: '600',
    textAlign: 'right',
    marginTop: 2,
  },
  chevron: {
    color: '#C084FC',
    fontSize: 22,
    fontWeight: '600',
    marginLeft: 4,
    marginRight: 2,
    lineHeight: 24,
  },
});
