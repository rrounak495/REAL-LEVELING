import React from 'react';
import { View, Text, StyleSheet, Pressable, Image } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle } from 'react-native-svg';
import * as Haptics from 'expo-haptics';

import type { LeaderboardUser } from '@/db/repositories/supabase/ProgressionRepository';
import { RankBadge } from './RankBadge';
import { useTheme } from '@theme';

export interface FriendRowItemProps {
  friend: LeaderboardUser;
  index: number;
  onPress?: () => void;
  onMenuPress: (friend: LeaderboardUser) => void;
}

function ThreeDotsIcon({ size = 18, color = '#9CA3AF' }: { size?: number; color?: string }) {
  return (
    <Svg height={size} viewBox="0 0 24 24" width={size}>
      <Circle cx="12" cy="5" fill={color} r="2" />
      <Circle cx="12" cy="12" fill={color} r="2" />
      <Circle cx="12" cy="19" fill={color} r="2" />
    </Svg>
  );
}

export const FriendRowItem = React.memo(function FriendRowItem({
  friend,
  index,
  onPress,
  onMenuPress,
}: FriendRowItemProps) {
  const { isLight } = useTheme();
  const accentColor = friend.rankInfo.color || '#C084FC';
  const positionNumber = index + 1;

  const handleMenuPress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onMenuPress(friend);
  };

  return (
    <Pressable
      accessibilityLabel={`Friend ${friend.username}, Rank position ${positionNumber}`}
      accessibilityRole="button"
      style={[styles.rowCard, isLight && { backgroundColor: '#FFFFFF', borderColor: '#E2E6EF' }]}
      onPress={onPress}
    >
      {/* 1. Position Number */}
      <Text style={[styles.positionText, isLight && { color: '#78869A' }]}>{positionNumber}.</Text>

      {/* 2. Avatar with Glow Ring */}
      <View style={[styles.avatarRing, { borderColor: accentColor }]}>
        {friend.avatarUrl ? (
          <Image source={{ uri: friend.avatarUrl }} style={styles.avatarImage} />
        ) : (
          <LinearGradient
            colors={isLight ? ['#F6F7FB', '#EDE9FE'] : ['#1E1038', '#0F0820']}
            end={{ x: 1, y: 1 }}
            start={{ x: 0, y: 0 }}
            style={styles.avatarFallback}
          >
            <Text style={[styles.avatarInitial, { color: accentColor }]}>
              {friend.username.charAt(0).toUpperCase()}
            </Text>
          </LinearGradient>
        )}
      </View>

      {/* 3. Username */}
      <Text
        ellipsizeMode="tail"
        numberOfLines={1}
        style={[styles.usernameText, isLight && { color: '#172033' }]}
      >
        {friend.username}
      </Text>

      {/* 4. Rank Crest & Level Row */}
      <View style={styles.rankBadgeWrapper}>
        <RankBadge layout="badge-only" rank={friend.rankInfo} size="sm" />
      </View>

      <View style={styles.rankTitleBlock}>
        <Text style={[styles.rankTitleText, { color: accentColor }]}>{friend.rankInfo.title}</Text>
        <View style={[styles.rankAccentBar, { backgroundColor: accentColor }]} />
      </View>

      <Text style={[styles.dividerPipe, isLight && { color: '#CBD5E1' }]}>|</Text>
      <Text style={[styles.levelText, isLight && { color: '#536174' }]}>Lv {friend.level}</Text>

      {/* 5. Three Dots Menu Action */}
      <Pressable
        accessibilityLabel={`Options for ${friend.username}`}
        accessibilityRole="button"
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        style={styles.menuBtn}
        onPress={handleMenuPress}
      >
        <ThreeDotsIcon color={isLight ? '#78869A' : '#9CA3AF'} size={18} />
      </Pressable>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(18, 11, 38, 0.55)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.15)',
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 8,
  },
  positionText: {
    color: '#9CA3AF',
    fontSize: 15,
    fontWeight: '700',
    width: 24,
    marginRight: 6,
    flexShrink: 0,
  },
  avatarRing: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1.8,
    overflow: 'hidden',
    backgroundColor: '#110A24',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
    flexShrink: 0,
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  avatarFallback: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontSize: 18,
    fontWeight: '800',
  },
  usernameText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    flex: 1,
    minWidth: 40,
    marginRight: 8,
  },
  rankBadgeWrapper: {
    marginRight: 6,
    flexShrink: 0,
  },
  rankTitleBlock: {
    alignItems: 'flex-start',
    marginRight: 6,
    flexShrink: 0,
  },
  rankTitleText: {
    fontSize: 11.5,
    fontWeight: '800',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  rankAccentBar: {
    width: '100%',
    height: 2,
    borderRadius: 1,
    marginTop: 2,
  },
  dividerPipe: {
    color: 'rgba(255, 255, 255, 0.25)',
    fontSize: 12,
    marginRight: 6,
  },
  levelText: {
    color: '#E2E8F0',
    fontSize: 12.5,
    fontWeight: '700',
    marginRight: 8,
  },
  menuBtn: {
    padding: 4,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
