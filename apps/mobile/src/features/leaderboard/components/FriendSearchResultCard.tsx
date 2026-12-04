import React from 'react';
import { View, Text, StyleSheet, Pressable, Image, ActivityIndicator } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path, Circle } from 'react-native-svg';
import * as Haptics from 'expo-haptics';

import type { LeaderboardUser } from '@/db/repositories/supabase/ProgressionRepository';
import { RankBadge } from './RankBadge';
import { useTheme } from '@theme';

export type FriendshipState = 'none' | 'pending' | 'friends' | 'incoming' | 'self';

export interface FriendSearchResultCardProps {
  user: LeaderboardUser;
  state: FriendshipState;
  requestId?: string | undefined;
  isHighlighted?: boolean | undefined;
  onAdd: (userId: string) => void;
  onAccept: (requestId: string, userId: string) => void;
  onDecline?: ((requestId: string, userId: string) => void) | undefined;
  isActionLoading?: boolean | undefined;
}

function VerifiedBadge({ size = 16 }: { size?: number }) {
  return (
    <Svg height={size} viewBox="0 0 24 24" width={size}>
      <Path
        d="M 12 2 L 17.5 4.5 L 21.5 9 L 21 15 L 16.5 19.5 L 12 21.5 L 7.5 19.5 L 3 15 L 2.5 9 L 6.5 4.5 Z"
        fill="#A855F7"
      />
      <Path
        d="M 8.5 12 L 11 14.5 L 16 9.5"
        fill="none"
        stroke="#FFFFFF"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2.4"
      />
    </Svg>
  );
}

function UserAddIcon({ size = 15, color = '#FFFFFF' }: { size?: number; color?: string }) {
  return (
    <Svg height={size} viewBox="0 0 24 24" width={size}>
      <Path
        d="M 15 21 V 19 C 15 16.79 13.21 15 11 15 H 4 C 1.79 15 0 16.79 0 19 V 21"
        fill="none"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
      />
      <Circle
        cx="7.5"
        cy="7"
        fill="none"
        r="4"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
      />
      <Path
        d="M 19 8 V 14 M 16 11 H 22"
        fill="none"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2.4"
      />
    </Svg>
  );
}

function MiniCrownIcon({ size = 16 }: { size?: number }) {
  return (
    <Svg height={size} viewBox="0 0 24 16" width={size}>
      <Path
        d="M 2 14 L 4 4 L 8.5 9 L 12 2 L 15.5 9 L 20 4 L 22 14 Z"
        fill="#FBBF24"
        stroke="#F59E0B"
        strokeLinejoin="round"
        strokeWidth="1.2"
      />
    </Svg>
  );
}

export function FriendSearchResultCard({
  user,
  state,
  requestId,
  isHighlighted = false,
  onAdd,
  onAccept,
  onDecline,
  isActionLoading = false,
}: FriendSearchResultCardProps) {
  const { isLight } = useTheme();
  const isHighTier =
    user.rankInfo.code === 'R7' ||
    user.rankInfo.code === 'R8' ||
    user.rankInfo.code === 'R6' ||
    isHighlighted;

  const accentColor = user.rankInfo.color || '#C084FC';
  const avatarBorderColor = isHighlighted ? '#F59E0B' : accentColor;

  const handleAdd = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    onAdd(user.userId);
  };

  const handleAccept = () => {
    if (requestId) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      onAccept(requestId, user.userId);
    }
  };

  const handleDecline = () => {
    if (requestId && onDecline) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      onDecline(requestId, user.userId);
    }
  };

  return (
    <View style={[styles.card, isHighlighted && styles.cardHighlighted]}>
      {/* Left: Avatar with Ring & Crown */}
      <View style={styles.avatarWrapper}>
        {isHighTier && (
          <View style={styles.crownContainer}>
            <MiniCrownIcon size={14} />
          </View>
        )}
        <View style={[styles.avatarRing, { borderColor: avatarBorderColor }]}>
          {user.avatarUrl ? (
            <Image source={{ uri: user.avatarUrl }} style={styles.avatarImage} />
          ) : (
            <LinearGradient
              colors={['#1E1038', '#0F0820']}
              end={{ x: 1, y: 1 }}
              start={{ x: 0, y: 0 }}
              style={styles.avatarFallback}
            >
              <Text style={[styles.avatarInitial, { color: avatarBorderColor }]}>
                {user.username.charAt(0).toUpperCase()}
              </Text>
            </LinearGradient>
          )}
        </View>
      </View>

      {/* Center: Info Column */}
      <View style={styles.infoCol}>
        {/* Username + Verified Badge */}
        <View style={styles.usernameRow}>
          <Text
            ellipsizeMode="tail"
            numberOfLines={1}
            style={[styles.usernameText, isLight && { color: '#172033' }]}
          >
            {user.username}
          </Text>
          <View style={styles.badgeWrapper}>
            <VerifiedBadge size={14} />
          </View>
        </View>

        {/* Sub-row: Hexagonal Rank Crest + Title + Line + Level */}
        {state === 'incoming' ? (
          <View style={styles.incomingSubRow}>
            <RankBadge layout="badge-only" rank={user.rankInfo} size="sm" />
            <Text numberOfLines={1} style={[styles.levelText, isLight && { color: '#536174' }]}>
              Lv {user.level}
            </Text>
          </View>
        ) : (
          <View style={styles.rankSubRow}>
            <RankBadge layout="badge-only" rank={user.rankInfo} size="sm" />
            <View style={styles.rankTitleBlock}>
              <Text
                ellipsizeMode="tail"
                numberOfLines={1}
                style={[styles.rankTitleText, { color: accentColor }]}
              >
                {user.rankInfo.title}
              </Text>
              <View style={[styles.rankAccentBar, { backgroundColor: accentColor }]} />
            </View>
            <Text style={[styles.dividerPipe, isLight && { color: '#CBD5E1' }]}>|</Text>
            <Text style={[styles.levelText, isLight && { color: '#536174' }]}>Lv {user.level}</Text>
          </View>
        )}
      </View>

      {/* Right: Action Button */}
      <View style={styles.actionCol}>
        {isActionLoading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator color="#C084FC" size="small" />
          </View>
        ) : state === 'none' ? (
          /* State A: Not Friends -> [ 👤+ Add ] */
          <Pressable
            accessibilityLabel={`Send friend request to ${user.username}`}
            accessibilityRole="button"
            style={styles.addBtnContainer}
            onPress={handleAdd}
          >
            <LinearGradient
              colors={['#8B5CF6', '#D946EF']}
              end={{ x: 1, y: 0.5 }}
              start={{ x: 0, y: 0.5 }}
              style={styles.addBtnGradient}
            >
              <UserAddIcon color="#FFFFFF" size={14} />
              <Text style={styles.addBtnText}>Add</Text>
            </LinearGradient>
          </Pressable>
        ) : state === 'pending' ? (
          /* State B: Request Sent -> [ Pending ] */
          <View
            style={[
              styles.pendingBtn,
              isLight && { backgroundColor: '#F1F5F9', borderColor: '#E2E6EF' },
            ]}
          >
            <Text style={[styles.pendingBtnText, isLight && { color: '#78869A' }]}>Pending</Text>
          </View>
        ) : state === 'friends' ? (
          /* State C: Already Friends -> [ ✓ Friends ] */
          <View style={styles.friendsBtn}>
            <Text style={styles.friendsCheckIcon}>✓</Text>
            <Text style={styles.friendsBtnText}>Friends</Text>
          </View>
        ) : state === 'incoming' ? (
          /* State D: Incoming Request -> [ ✓ Accept ] [ Decline ] */
          <View style={styles.incomingActionsGroup}>
            <Pressable
              accessibilityLabel={`Accept friend request from ${user.username}`}
              accessibilityRole="button"
              style={styles.acceptBtnContainer}
              onPress={handleAccept}
            >
              <LinearGradient
                colors={['#059669', '#10B981']}
                end={{ x: 1, y: 0.5 }}
                start={{ x: 0, y: 0.5 }}
                style={styles.acceptBtnGradient}
              >
                <Text style={styles.acceptBtnText}>✓ Accept</Text>
              </LinearGradient>
            </Pressable>
            {onDecline && (
              <Pressable
                accessibilityLabel={`Decline friend request from ${user.username}`}
                accessibilityRole="button"
                style={styles.declineBtnContainer}
                onPress={handleDecline}
              >
                <Text style={styles.declineBtnText}>Decline</Text>
              </Pressable>
            )}
          </View>
        ) : (
          /* State E: Current Logged-in User */
          <View style={[styles.selfTag, isLight && { backgroundColor: '#F1F5F9' }]}>
            <Text style={[styles.selfTagText, isLight && { color: '#78869A' }]}>You</Text>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(18, 11, 38, 0.85)',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.28)',
    paddingVertical: 10,
    paddingHorizontal: 10,
    marginBottom: 8,
    overflow: 'hidden',
  },
  cardHighlighted: {
    borderColor: '#F59E0B',
    borderWidth: 1.5,
    shadowColor: '#F59E0B',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.65,
    shadowRadius: 10,
    elevation: 5,
  },
  avatarWrapper: {
    position: 'relative',
    marginRight: 8,
    flexShrink: 0,
  },
  crownContainer: {
    position: 'absolute',
    top: -10,
    left: '50%',
    marginLeft: -7,
    zIndex: 10,
  },
  avatarRing: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    overflow: 'hidden',
    backgroundColor: '#110A24',
    alignItems: 'center',
    justifyContent: 'center',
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
  infoCol: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  incomingSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexShrink: 1,
    minWidth: 0,
    marginTop: 2,
  },
  usernameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
  },
  usernameText: {
    flexShrink: 1,
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  badgeWrapper: {
    marginLeft: 4,
    flexShrink: 0,
  },
  rankSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexWrap: 'nowrap',
  },
  rankTitleBlock: {
    flexShrink: 1,
    minWidth: 0,
    alignItems: 'flex-start',
  },
  rankTitleText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  rankAccentBar: {
    width: '100%',
    height: 2,
    borderRadius: 1,
    marginTop: 1.5,
  },
  dividerPipe: {
    color: 'rgba(255, 255, 255, 0.25)',
    fontSize: 11,
    marginHorizontal: 1,
    flexShrink: 0,
  },
  levelText: {
    color: '#E2E8F0',
    fontSize: 11.5,
    fontWeight: '700',
    flexShrink: 0,
  },
  actionCol: {
    flexShrink: 0,
    alignItems: 'flex-end',
    justifyContent: 'center',
    marginLeft: 6,
  },
  loadingBox: {
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  addBtnContainer: {
    borderRadius: 16,
    overflow: 'hidden',
    minWidth: 74,
    shadowColor: '#C084FC',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.65,
    shadowRadius: 6,
    elevation: 4,
  },
  addBtnGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 16,
    minWidth: 74,
  },
  addBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  pendingBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6.5,
    borderRadius: 16,
    minWidth: 74,
    backgroundColor: 'rgba(32, 22, 52, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.28)',
  },
  pendingBtnText: {
    color: '#9CA3AF',
    fontSize: 11.5,
    fontWeight: '600',
  },
  friendsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6.5,
    borderRadius: 16,
    minWidth: 74,
    backgroundColor: 'rgba(6, 78, 59, 0.35)',
    borderWidth: 1.5,
    borderColor: '#059669',
  },
  friendsCheckIcon: {
    color: '#34D399',
    fontSize: 12,
    fontWeight: '800',
  },
  friendsBtnText: {
    color: '#34D399',
    fontSize: 11.5,
    fontWeight: '700',
  },
  incomingActionsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexShrink: 0,
    flexWrap: 'nowrap',
  },
  acceptBtnContainer: {
    borderRadius: 14,
    overflow: 'hidden',
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.5,
    shadowRadius: 5,
    elevation: 3,
    flexShrink: 0,
  },
  acceptBtnGradient: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    paddingVertical: 5.5,
    borderRadius: 14,
  },
  acceptBtnText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '800',
    includeFontPadding: false,
  },
  declineBtnContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 7,
    paddingVertical: 5,
    borderRadius: 14,
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.35)',
    flexShrink: 0,
  },
  declineBtnText: {
    color: '#F87171',
    fontSize: 11,
    fontWeight: '700',
    includeFontPadding: false,
  },
  selfTag: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    minWidth: 50,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  selfTagText: {
    color: '#71717A',
    fontSize: 11.5,
    fontWeight: '600',
  },
});
