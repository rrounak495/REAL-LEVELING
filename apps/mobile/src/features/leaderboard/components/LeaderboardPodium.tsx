import React from 'react';
import { View, Text, StyleSheet, Image, Pressable } from 'react-native';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { RankBadge } from './RankBadge';
import { useTheme } from '@/theme';
import type { LeaderboardUser } from '@/db/repositories/supabase/ProgressionRepository';

export interface LeaderboardPodiumProps {
  top3: readonly LeaderboardUser[];
  onPressUser?: ((user: LeaderboardUser) => void) | undefined;
}

function CrownIcon({
  position,
  color,
  strokeColor,
  size = 20,
}: {
  position: 1 | 2 | 3;
  color: string;
  strokeColor: string;
  size?: number;
}) {
  if (position === 1) {
    return (
      <Svg height={size} viewBox="0 0 28 20" width={size * 1.4}>
        <Path
          d="M 2 17 L 3 6 L 8 11 L 14 2 L 20 11 L 25 6 L 26 17 Z"
          fill="#F59E0B"
          stroke="#FDE047"
          strokeLinejoin="round"
          strokeWidth="1.5"
        />
        {/* Crown Jewel Accents */}
        <Path d="M 14 9 L 15.5 12 L 14 14.5 L 12.5 12 Z" fill="#EF4444" />
      </Svg>
    );
  }

  return (
    <Svg height={size} viewBox="0 0 24 18" width={size * 1.33}>
      <Path
        d="M 2 16 L 3 5 L 7.5 10 L 12 3 L 16.5 10 L 21 5 L 22 16 Z"
        fill={color}
        stroke={strokeColor}
        strokeLinejoin="round"
        strokeWidth="1.4"
      />
    </Svg>
  );
}

function PodiumColumn({
  user,
  position,
  onPressUser,
}: {
  user: LeaderboardUser | undefined;
  position: 1 | 2 | 3;
  onPressUser?: ((user: LeaderboardUser) => void) | undefined;
}) {
  const { isLight } = useTheme();

  if (!user) {
    return <View style={styles.podiumCol} />;
  }
  const isFirst = position === 1;

  const medalConfig = isFirst
    ? {
        themeColor: '#F59E0B',
        accentColor: '#FDE047',
        badgeBg: '#F59E0B',
        borderColor: '#F59E0B',
        glowColor: 'rgba(245, 158, 11, 0.55)',
        crownColor: '#FBBF24',
        crownStroke: '#FDE047',
        cardHeight: 205,
        avatarSize: 74,
        cardGradient: isLight
          ? ['#FFFBEB', '#FEF3C7']
          : ['rgba(35, 23, 8, 0.95)', 'rgba(15, 10, 25, 0.98)'],
      }
    : position === 2
      ? {
          themeColor: '#0284C7',
          accentColor: '#38BDF8',
          badgeBg: '#0284C7',
          borderColor: '#38BDF8',
          glowColor: 'rgba(56, 189, 248, 0.45)',
          crownColor: '#0284C7',
          crownStroke: '#38BDF8',
          cardHeight: 180,
          avatarSize: 64,
          cardGradient: isLight
            ? ['#F0F9FF', '#E0F2FE']
            : ['rgba(8, 20, 42, 0.95)', 'rgba(10, 10, 25, 0.98)'],
        }
      : {
          themeColor: '#EA580C',
          accentColor: '#FB923C',
          badgeBg: '#EA580C',
          borderColor: '#EA580C',
          glowColor: 'rgba(234, 88, 12, 0.45)',
          crownColor: '#C2410C',
          crownStroke: '#FB923C',
          cardHeight: 170,
          avatarSize: 60,
          cardGradient: isLight
            ? ['#FFF7ED', '#FFEDD5']
            : ['rgba(38, 16, 10, 0.95)', 'rgba(10, 10, 25, 0.98)'],
        };

  return (
    <Animated.View
      entering={FadeInUp.delay(position === 1 ? 100 : position === 2 ? 200 : 300)
        .springify()
        .damping(14)}
      style={[
        styles.podiumCol,
        isFirst && styles.podiumColCenter,
        { minHeight: medalConfig.cardHeight + 40 },
      ]}
    >
      <Pressable
        accessibilityHint="Opens leveler profile and friend options"
        accessibilityLabel={`View ${user.username}`}
        accessibilityRole="button"
        style={styles.podiumPressable}
        onPress={() => {
          if (onPressUser) {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
            onPressUser(user);
          }
        }}
      >
        {/* Crown */}
        <View style={styles.crownContainer}>
          <CrownIcon
            color={medalConfig.crownColor}
            position={position}
            size={isFirst ? 24 : 18}
            strokeColor={medalConfig.crownStroke}
          />
        </View>

        {/* Avatar Container with Glow Ring */}
        <View
          style={[
            styles.avatarRing,
            {
              width: medalConfig.avatarSize + 8,
              height: medalConfig.avatarSize + 8,
              borderRadius: (medalConfig.avatarSize + 8) / 2,
              borderColor: medalConfig.borderColor,
              shadowColor: medalConfig.glowColor,
            },
          ]}
        >
          {user.avatarUrl ? (
            <Image
              source={{ uri: user.avatarUrl }}
              style={[
                styles.avatarImg,
                {
                  width: medalConfig.avatarSize,
                  height: medalConfig.avatarSize,
                  borderRadius: medalConfig.avatarSize / 2,
                },
              ]}
            />
          ) : (
            <View
              style={[
                styles.avatarFallback,
                {
                  width: medalConfig.avatarSize,
                  height: medalConfig.avatarSize,
                  borderRadius: medalConfig.avatarSize / 2,
                  backgroundColor: isLight ? '#FFFFFF' : 'rgba(30, 20, 50, 0.9)',
                  borderColor: medalConfig.borderColor,
                },
              ]}
            >
              <Text
                style={[
                  styles.avatarInitials,
                  { fontSize: isFirst ? 26 : 22, color: medalConfig.accentColor },
                ]}
              >
                {user.username.charAt(0).toUpperCase()}
              </Text>
            </View>
          )}

          {/* Position Badge Number Circle */}
          <View style={[styles.posBadge, { backgroundColor: medalConfig.badgeBg }]}>
            <Text style={styles.posBadgeText}>{position}</Text>
          </View>
        </View>

        {/* Podium Base Card */}
        <View
          style={[
            styles.podiumCardBase,
            {
              borderColor: medalConfig.borderColor,
              shadowColor: medalConfig.glowColor,
              height: medalConfig.cardHeight,
            },
          ]}
        >
          <LinearGradient
            colors={medalConfig.cardGradient as [string, string]}
            end={{ x: 0.5, y: 1 }}
            start={{ x: 0.5, y: 0 }}
            style={styles.cardGradient}
          >
            {/* User Name */}
            <Text
              numberOfLines={1}
              style={[
                styles.userName,
                isFirst && styles.userNameFirst,
                isLight && { color: '#172033' },
              ]}
            >
              {user.username}
            </Text>

            {/* Rank Badge */}
            <View style={styles.badgeWrapper}>
              <RankBadge layout="badge-only" rank={user.rankInfo} size={isFirst ? 'md' : 'sm'} />
              <Text
                numberOfLines={1}
                style={[
                  styles.rankTitle,
                  { color: isLight ? '#536174' : user.rankInfo.color || '#FFFFFF' },
                ]}
              >
                {user.rankInfo.code} {user.rankInfo.name || user.rankInfo.title}
              </Text>
            </View>

            {/* Level & XP */}
            <View style={styles.statsColumn}>
              <Text
                style={[
                  styles.levelText,
                  isFirst && styles.levelTextFirst,
                  isLight && { color: '#7138D4' },
                ]}
              >
                Lv {user.level}
              </Text>
              <Text
                style={[
                  styles.xpText,
                  isFirst && styles.xpTextFirst,
                  isLight && { color: isFirst ? '#B45309' : '#536174' },
                ]}
              >
                {user.totalXp.toLocaleString()} XP
              </Text>
            </View>
          </LinearGradient>
        </View>
      </Pressable>
    </Animated.View>
  );
}

export function LeaderboardPodium({ top3, onPressUser }: LeaderboardPodiumProps) {
  const first = top3[0];
  const second = top3[1];
  const third = top3[2];

  if (!first && !second && !third) return null;

  return (
    <View style={styles.podiumRow}>
      {/* #2 Left */}
      <PodiumColumn position={2} user={second} onPressUser={onPressUser} />

      {/* #1 Center (Elevated) */}
      <PodiumColumn position={1} user={first} onPressUser={onPressUser} />

      {/* #3 Right */}
      <PodiumColumn position={3} user={third} onPressUser={onPressUser} />
    </View>
  );
}

const styles = StyleSheet.create({
  podiumRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 10,
    marginTop: 18,
    marginBottom: 20,
    paddingHorizontal: 8,
  },
  podiumCol: {
    flex: 1,
    maxWidth: 116,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  podiumPressable: {
    width: '100%',
    alignItems: 'center',
  },
  podiumColCenter: {
    maxWidth: 128,
    zIndex: 2,
    marginBottom: 6,
  },
  crownContainer: {
    marginBottom: 4,
    height: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarRing: {
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    zIndex: 3,
    marginBottom: -16,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 10,
    elevation: 8,
  },
  avatarImg: {
    resizeMode: 'cover',
  },
  avatarFallback: {
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
  },
  avatarInitials: {
    fontWeight: '800',
  },
  posBadge: {
    position: 'absolute',
    bottom: -6,
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  posBadgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  podiumCardBase: {
    width: '100%',
    borderRadius: 18,
    borderWidth: 1.5,
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 12,
    elevation: 6,
  },
  cardGradient: {
    flex: 1,
    paddingTop: 24,
    paddingBottom: 12,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  userName: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  userNameFirst: {
    fontSize: 14.5,
    fontWeight: '800',
  },
  badgeWrapper: {
    marginVertical: 4,
    alignItems: 'center',
  },
  rankTitle: {
    color: '#FFFFFF',
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginTop: 3,
  },
  statsColumn: {
    alignItems: 'center',
    marginTop: 2,
  },
  levelText: {
    color: '#C084FC',
    fontSize: 12,
    fontWeight: '800',
  },
  levelTextFirst: {
    color: '#E879F9',
    fontSize: 13.5,
  },
  xpText: {
    color: '#9CA3AF',
    fontSize: 10.5,
    fontWeight: '600',
    marginTop: 1,
  },
  xpTextFirst: {
    color: '#FEF08A',
    fontWeight: '700',
  },
});
