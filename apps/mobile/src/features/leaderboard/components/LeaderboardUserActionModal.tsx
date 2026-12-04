import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  Pressable,
  Image,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';

import { useAuthStore } from '@/store/auth.store';
import { useTheme } from '@theme';
import { interstitialAdManager } from '@/services/ads/InterstitialAdManager';
import { RankBadge } from './RankBadge';
import {
  useUserFriendships,
  useSendFriendRequest,
  useAcceptFriendRequest,
  useDeclineFriendRequest,
  useRemoveFriend,
} from '../hooks/useFriendSearch';
import type { LeaderboardUser } from '@/db/repositories/supabase/ProgressionRepository';
import type { FriendshipState } from './FriendSearchResultCard';

export interface LeaderboardUserActionModalProps {
  user: LeaderboardUser | null;
  visible: boolean;
  onClose: () => void;
}

export function LeaderboardUserActionModal({
  user,
  visible,
  onClose,
}: LeaderboardUserActionModalProps) {
  const { isLight } = useTheme();
  const { user: authUser } = useAuthStore();
  const currentUserId = authUser?.id;

  const [isActionLoading, setIsActionLoading] = useState(false);
  const [optimisticState, setOptimisticState] = useState<FriendshipState | null>(null);
  const hasCompletedActionRef = useRef(false);
  const isDismissingRef = useRef(false);

  useEffect(() => {
    if (visible) {
      hasCompletedActionRef.current = false;
      isDismissingRef.current = false;
    }
  }, [visible, user?.userId]);

  const { data: userFriendships = [] } = useUserFriendships(currentUserId, visible);
  const sendRequestMutation = useSendFriendRequest();
  const acceptRequestMutation = useAcceptFriendRequest();
  const declineRequestMutation = useDeclineFriendRequest();
  const removeFriendMutation = useRemoveFriend();

  if (!user) return null;

  // Determine friendship state
  let relationshipState: FriendshipState = 'none';
  let incomingRequestId: string | undefined = undefined;

  if (optimisticState) {
    relationshipState = optimisticState;
  } else if (currentUserId && user.userId === currentUserId) {
    relationshipState = 'self';
  } else {
    const friendship = userFriendships.find(
      (f) =>
        (f.user_id === currentUserId && f.friend_id === user.userId) ||
        (f.friend_id === currentUserId && f.user_id === user.userId),
    );

    if (friendship) {
      if (friendship.status === 'accepted') {
        relationshipState = 'friends';
      } else if (friendship.status === 'pending') {
        if (friendship.user_id === currentUserId) {
          relationshipState = 'pending'; // Current user sent it
        } else {
          relationshipState = 'incoming'; // Target user sent it -> current user can accept
          incomingRequestId = friendship.id;
        }
      }
    }
  }

  const handleSendFriendRequest = async () => {
    if (!currentUserId || !user) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    setIsActionLoading(true);
    setOptimisticState('pending');

    try {
      await sendRequestMutation.mutateAsync({
        userId: currentUserId,
        targetUserId: user.userId,
      });
      hasCompletedActionRef.current = true;
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (err: unknown) {
      setOptimisticState(null);
      const msg = err instanceof Error ? err.message : 'Could not send friend request.';
      Alert.alert('Friend Request Failed', msg);
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleAcceptFriendRequest = async () => {
    if (!currentUserId || !incomingRequestId) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    setIsActionLoading(true);
    setOptimisticState('friends');

    try {
      await acceptRequestMutation.mutateAsync({
        requestId: incomingRequestId,
        userId: currentUserId,
      });
      hasCompletedActionRef.current = true;
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (err: unknown) {
      setOptimisticState(null);
      const msg = err instanceof Error ? err.message : 'Could not accept friend request.';
      Alert.alert('Action Failed', msg);
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleDeclineFriendRequest = async () => {
    if (!currentUserId || !incomingRequestId) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setIsActionLoading(true);
    setOptimisticState('none');

    try {
      await declineRequestMutation.mutateAsync({
        requestId: incomingRequestId,
        userId: currentUserId,
      });
      hasCompletedActionRef.current = true;
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      handleDismiss();
    } catch (err: unknown) {
      setOptimisticState(null);
      const msg = err instanceof Error ? err.message : 'Could not decline friend request.';
      Alert.alert('Action Failed', msg);
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleUnfriendPress = () => {
    if (!currentUserId || !user) return;
    Alert.alert(
      'Unfriend Leveler',
      `Are you sure you want to remove ${user.username} from your friends?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Unfriend',
          style: 'destructive',
          onPress: async () => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
            setIsActionLoading(true);
            setOptimisticState('none');

            try {
              await removeFriendMutation.mutateAsync({
                userId: currentUserId,
                friendId: user.userId,
              });
              hasCompletedActionRef.current = true;
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
              handleDismiss();
            } catch (err: unknown) {
              setOptimisticState(null);
              const msg = err instanceof Error ? err.message : 'Could not remove friend.';
              Alert.alert('Unfriend Failed', msg);
            } finally {
              setIsActionLoading(false);
            }
          },
        },
      ],
    );
  };

  const handleDismiss = () => {
    if (isDismissingRef.current || isActionLoading) return;
    isDismissingRef.current = true;
    Haptics.selectionAsync().catch(() => {});
    const shouldOfferPlacementA = hasCompletedActionRef.current;
    hasCompletedActionRef.current = false;
    const finishDismiss = () => {
      setOptimisticState(null);
      onClose();
    };
    if (shouldOfferPlacementA) {
      interstitialAdManager.maybeShowAndContinue('rank_leaderboard_action_exit', finishDismiss);
    } else {
      finishDismiss();
    }
  };

  return (
    <Modal
      hardwareAccelerated
      statusBarTranslucent
      transparent
      animationType="fade"
      visible={visible}
      onRequestClose={handleDismiss}
    >
      <Pressable style={styles.backdrop} onPress={handleDismiss}>
        {/* Prevent taps inside the card from closing the modal */}
        <Pressable style={styles.cardWrapper} onPress={(e) => e.stopPropagation()}>
          <LinearGradient
            colors={['#1F1138', '#0E071D']}
            end={{ x: 0.5, y: 1 }}
            start={{ x: 0.5, y: 0 }}
            style={styles.cardGradient}
          >
            {/* Top Close Button (✕) */}
            <Pressable
              accessibilityLabel="Close leveler modal"
              accessibilityRole="button"
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              style={[styles.closeBtn, isLight && { backgroundColor: '#F1F5F9' }]}
              onPress={handleDismiss}
            >
              <Text style={[styles.closeBtnText, isLight && { color: '#536174' }]}>✕</Text>
            </Pressable>

            {/* Avatar with Glow Ring */}
            <View style={[styles.avatarRing, { borderColor: user.rankInfo.badgeBg || '#8B5CF6' }]}>
              {user.avatarUrl ? (
                <Image source={{ uri: user.avatarUrl }} style={styles.avatarImg} />
              ) : (
                <View style={styles.avatarFallback}>
                  <Text style={styles.avatarInitials}>{user.username.charAt(0).toUpperCase()}</Text>
                </View>
              )}
            </View>

            {/* Username + Hexagonal Verified Badge */}
            <View style={styles.usernameRow}>
              <Text numberOfLines={1} style={styles.usernameText}>
                {user.username}
              </Text>
              <View style={styles.verifiedBadge}>
                <Text style={styles.verifiedCheck}>✓</Text>
              </View>
            </View>

            {/* Rank Crest + Title with Colored Accent Line */}
            <View style={styles.rankBadgeWrapper}>
              <RankBadge darkSurface layout="horizontal" rank={user.rankInfo} size="md" />
              <View
                style={[
                  styles.titleUnderline,
                  { backgroundColor: user.rankInfo.badgeBg || '#A855F7' },
                ]}
              />
            </View>

            {/* Stats Row: Level & XP */}
            <View
              style={[
                styles.statsRow,
                isLight && { backgroundColor: '#FFFFFF', borderColor: '#E2E6EF' },
              ]}
            >
              <View style={styles.statPill}>
                <Text style={[styles.statLabel, isLight && { color: '#536174' }]}>LEVEL</Text>
                <Text style={[styles.statValue, isLight && { color: '#172033' }]}>
                  Lv {user.level}
                </Text>
              </View>
              <View style={[styles.statDivider, isLight && { backgroundColor: '#E2E6EF' }]} />
              <View style={styles.statPill}>
                <Text style={[styles.statLabel, isLight && { color: '#536174' }]}>EXPERIENCE</Text>
                <Text style={[styles.statValue, isLight && { color: '#172033' }]}>
                  {user.totalXp.toLocaleString()} XP
                </Text>
              </View>
            </View>

            {/* Action Buttons Section */}
            <View style={styles.actionsSection}>
              {/* 1. Add Friend Button */}
              {relationshipState === 'none' && (
                <Pressable
                  accessibilityLabel="Add friend"
                  accessibilityRole="button"
                  disabled={isActionLoading}
                  style={styles.primaryBtn}
                  onPress={handleSendFriendRequest}
                >
                  <LinearGradient
                    colors={['#8B5CF6', '#D946EF']}
                    end={{ x: 1, y: 0.5 }}
                    start={{ x: 0, y: 0.5 }}
                    style={styles.primaryBtnGradient}
                  >
                    {isActionLoading ? (
                      <ActivityIndicator color="#FFFFFF" size="small" />
                    ) : (
                      <>
                        <Text style={styles.primaryBtnIcon}>👤+</Text>
                        <Text style={styles.primaryBtnText}>Add Friend</Text>
                      </>
                    )}
                  </LinearGradient>
                </Pressable>
              )}

              {/* 2. Outgoing Pending State */}
              {relationshipState === 'pending' && (
                <View
                  style={[
                    styles.pendingPill,
                    isLight && { backgroundColor: '#F1F5F9', borderColor: '#E2E6EF' },
                  ]}
                >
                  <Text style={styles.pendingIcon}>⏳</Text>
                  <Text style={[styles.pendingText, isLight && { color: '#536174' }]}>
                    Request Pending
                  </Text>
                </View>
              )}

              {/* 3. Incoming Request -> [ ✓ Accept Request ] and [ Decline ] */}
              {relationshipState === 'incoming' && (
                <View style={styles.incomingModalActions}>
                  <Pressable
                    accessibilityLabel="Accept friend request"
                    accessibilityRole="button"
                    disabled={isActionLoading}
                    style={styles.incomingAcceptBtn}
                    onPress={handleAcceptFriendRequest}
                  >
                    <LinearGradient
                      colors={['#059669', '#10B981']}
                      end={{ x: 1, y: 0.5 }}
                      start={{ x: 0, y: 0.5 }}
                      style={styles.primaryBtnGradient}
                    >
                      {isActionLoading ? (
                        <ActivityIndicator color="#FFFFFF" size="small" />
                      ) : (
                        <>
                          <Text style={styles.primaryBtnIcon}>✓</Text>
                          <Text style={styles.primaryBtnText}>Accept Request</Text>
                        </>
                      )}
                    </LinearGradient>
                  </Pressable>
                  <Pressable
                    accessibilityLabel="Decline friend request"
                    accessibilityRole="button"
                    disabled={isActionLoading}
                    style={styles.incomingDeclineBtn}
                    onPress={handleDeclineFriendRequest}
                  >
                    <Text style={styles.incomingDeclineBtnText}>Decline</Text>
                  </Pressable>
                </View>
              )}

              {/* 4. Already Friends State -> [ ✓ Friends ] and [ Unfriend ] */}
              {relationshipState === 'friends' && (
                <View style={styles.friendsActionsWrapper}>
                  <View style={styles.friendsPill}>
                    <Text style={styles.friendsIcon}>✓</Text>
                    <Text style={styles.friendsText}>Friends</Text>
                  </View>
                  <Pressable
                    accessibilityLabel="Unfriend leveler"
                    accessibilityRole="button"
                    disabled={isActionLoading}
                    style={styles.unfriendBtn}
                    onPress={handleUnfriendPress}
                  >
                    {isActionLoading ? (
                      <ActivityIndicator color="#EF4444" size="small" />
                    ) : (
                      <Text style={styles.unfriendBtnText}>Unfriend</Text>
                    )}
                  </Pressable>
                </View>
              )}

              {/* 5. Logged-in User ('self') */}
              {relationshipState === 'self' && (
                <View style={styles.selfPill}>
                  <Text style={styles.selfText}>You</Text>
                </View>
              )}

              {/* Cancel / Dismiss Button */}
              <Pressable
                accessibilityLabel="Cancel"
                accessibilityRole="button"
                style={[
                  styles.cancelBtn,
                  isLight && { backgroundColor: '#F1F5F9', borderColor: '#E2E6EF' },
                ]}
                onPress={handleDismiss}
              >
                <Text style={[styles.cancelBtnText, isLight && { color: '#536174' }]}>Cancel</Text>
              </Pressable>
            </View>
          </LinearGradient>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(4, 2, 10, 0.84)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  cardWrapper: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 26,
    borderWidth: 1.5,
    borderColor: 'rgba(168, 85, 247, 0.45)',
    overflow: 'hidden',
    shadowColor: '#8B5CF6',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.6,
    shadowRadius: 20,
    elevation: 12,
  },
  cardGradient: {
    paddingVertical: 24,
    paddingHorizontal: 22,
    alignItems: 'center',
  },
  closeBtn: {
    position: 'absolute',
    top: 14,
    right: 14,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  closeBtnText: {
    color: '#9CA3AF',
    fontSize: 13,
    fontWeight: '700',
  },
  avatarRing: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    shadowColor: '#A855F7',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 10,
    elevation: 6,
  },
  avatarImg: {
    width: 60,
    height: 60,
    borderRadius: 30,
    resizeMode: 'cover',
  },
  avatarFallback: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(45, 25, 75, 0.95)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    color: '#E9D5FF',
    fontSize: 24,
    fontWeight: '800',
  },
  usernameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
    gap: 6,
  },
  usernameText: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  verifiedBadge: {
    width: 17,
    height: 17,
    borderRadius: 8.5,
    backgroundColor: '#9333EA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  verifiedCheck: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '900',
  },
  rankBadgeWrapper: {
    alignItems: 'center',
    marginBottom: 16,
  },
  titleUnderline: {
    width: 38,
    height: 2.5,
    borderRadius: 1.5,
    marginTop: 4,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(15, 8, 30, 0.7)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.2)',
    paddingVertical: 10,
    paddingHorizontal: 16,
    width: '100%',
    marginBottom: 20,
  },
  statPill: {
    flex: 1,
    alignItems: 'center',
  },
  statDivider: {
    width: 1,
    height: 28,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  statLabel: {
    color: '#9CA3AF',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
    marginBottom: 2,
  },
  statValue: {
    color: '#F3E8FF',
    fontSize: 14,
    fontWeight: '800',
  },
  actionsSection: {
    width: '100%',
    gap: 10,
  },
  primaryBtn: {
    width: '100%',
    height: 44,
    borderRadius: 22,
    overflow: 'hidden',
    shadowColor: '#8B5CF6',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.5,
    shadowRadius: 8,
    elevation: 4,
  },
  primaryBtnGradient: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  primaryBtnIcon: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  pendingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(20, 14, 38, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(168, 85, 247, 0.3)',
    borderRadius: 22,
    height: 44,
    gap: 6,
  },
  pendingIcon: {
    fontSize: 13,
  },
  pendingText: {
    color: '#A1A1AA',
    fontSize: 13.5,
    fontWeight: '700',
  },
  incomingModalActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    width: '100%',
  },
  incomingAcceptBtn: {
    flex: 1,
    height: 44,
    borderRadius: 22,
    overflow: 'hidden',
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.5,
    shadowRadius: 8,
    elevation: 4,
  },
  incomingDeclineBtn: {
    height: 44,
    paddingHorizontal: 16,
    borderRadius: 22,
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  incomingDeclineBtnText: {
    color: '#F87171',
    fontSize: 13,
    fontWeight: '700',
  },
  friendsActionsWrapper: {
    width: '100%',
    gap: 8,
  },
  friendsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.18)',
    borderWidth: 1.5,
    borderColor: '#10B981',
    borderRadius: 22,
    height: 44,
    gap: 6,
  },
  friendsIcon: {
    color: '#10B981',
    fontSize: 14,
    fontWeight: '900',
  },
  friendsText: {
    color: '#10B981',
    fontSize: 13.5,
    fontWeight: '800',
  },
  unfriendBtn: {
    width: '100%',
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    borderWidth: 1.5,
    borderColor: 'rgba(239, 68, 68, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  unfriendBtnText: {
    color: '#EF4444',
    fontSize: 13,
    fontWeight: '700',
  },
  selfPill: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 22,
    height: 44,
  },
  selfText: {
    color: '#9CA3AF',
    fontSize: 13,
    fontWeight: '700',
  },
  cancelBtn: {
    width: '100%',
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    color: '#E2E8F0',
    fontSize: 13,
    fontWeight: '700',
  },
});
