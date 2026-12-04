import React, { useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, Pressable, Alert } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { useTheme } from '@theme';

import { useAuthStore } from '@/store/auth.store';
import { FriendSearchSection } from './FriendSearchSection';
import { FriendPrivacyCard } from './FriendPrivacyCard';
import { FriendSearchResultCard } from './FriendSearchResultCard';
import { FriendRowItem } from './FriendRowItem';
import { UnfriendConfirmationModal } from './UnfriendConfirmationModal';
import {
  useRemoveFriend,
  useIncomingFriendRequests,
  useAcceptFriendRequest,
  useDeclineFriendRequest,
} from '../hooks/useFriendSearch';
import type { LeaderboardUser } from '@/db/repositories/supabase/ProgressionRepository';

export interface FriendsTabSectionProps {
  friends: LeaderboardUser[];
  isLoading?: boolean | undefined;
  isError?: boolean | undefined;
  onRefresh?: (() => void) | undefined;
}

export function FriendsTabSection({
  friends,
  isLoading = false,
  isError = false,
  onRefresh,
}: FriendsTabSectionProps) {
  const router = useRouter();
  const { isLight } = useTheme();
  const { user: authUser } = useAuthStore();
  const currentUserId = authUser?.id;

  const [selectedFriend, setSelectedFriend] = useState<LeaderboardUser | null>(null);
  const [unfriendModalVisible, setUnfriendModalVisible] = useState(false);
  const [isUnfriending, setIsUnfriending] = useState(false);
  const [acceptingRequestId, setAcceptingRequestId] = useState<string | null>(null);
  const [decliningRequestId, setDecliningRequestId] = useState<string | null>(null);

  // Incoming Requests & Mutations
  const { data: incomingRequests = [] } = useIncomingFriendRequests(currentUserId);
  const acceptRequestMutation = useAcceptFriendRequest();
  const declineRequestMutation = useDeclineFriendRequest();
  const removeFriendMutation = useRemoveFriend();

  const handleAcceptIncoming = async (requestId: string) => {
    if (!currentUserId) return;
    setAcceptingRequestId(requestId);

    try {
      await acceptRequestMutation.mutateAsync({
        requestId,
        userId: currentUserId,
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Could not accept friend request.';
      Alert.alert('Accept Failed', msg);
    } finally {
      setAcceptingRequestId(null);
    }
  };

  const handleDeclineIncoming = async (requestId: string) => {
    if (!currentUserId) return;
    setDecliningRequestId(requestId);

    try {
      await declineRequestMutation.mutateAsync({
        requestId,
        userId: currentUserId,
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Could not decline friend request.';
      Alert.alert('Decline Failed', msg);
    } finally {
      setDecliningRequestId(null);
    }
  };

  const handleConfirmUnfriend = async () => {
    if (!currentUserId || !selectedFriend) return;
    setIsUnfriending(true);

    try {
      await removeFriendMutation.mutateAsync({
        userId: currentUserId,
        friendId: selectedFriend.userId,
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setUnfriendModalVisible(false);
      setSelectedFriend(null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Could not remove friend.';
      Alert.alert('Unfriend Failed', msg);
    } finally {
      setIsUnfriending(false);
    }
  };

  return (
    <View style={styles.tabWrapper}>
      {/* 1. Premium Friend Search & Add Friend Section (Matching Reference Image) */}
      <FriendSearchSection />

      {/* 2. Privacy Setting Card ("Hide your profile from your friends" - Matching Reference Image) */}
      <FriendPrivacyCard />

      {/* 3. Incoming Friend Requests Container (Only shown when pending requests exist) */}
      {incomingRequests.length > 0 && (
        <View
          style={[
            styles.incomingContainer,
            isLight && {
              backgroundColor: '#FFFFFF',
              borderColor: '#10B981',
              shadowColor: 'rgba(0,0,0,0.06)',
            },
          ]}
        >
          <View style={styles.headerRow}>
            <View style={styles.titleColumn}>
              <View style={styles.incomingTitleRow}>
                <Text style={styles.headerTitle}>Incoming Requests</Text>
                <View style={styles.incomingBadge}>
                  <Text style={styles.incomingBadgeText}>{incomingRequests.length} NEW</Text>
                </View>
              </View>
              <LinearGradient
                colors={['#10B981', '#059669']}
                end={{ x: 1, y: 0.5 }}
                start={{ x: 0, y: 0.5 }}
                style={styles.incomingUnderline}
              />
            </View>
          </View>

          <View style={styles.incomingList}>
            {incomingRequests.map((item) => (
              <FriendSearchResultCard
                key={item.requestId}
                isActionLoading={
                  acceptingRequestId === item.requestId || decliningRequestId === item.requestId
                }
                requestId={item.requestId}
                state="incoming"
                user={item.user}
                onAccept={handleAcceptIncoming}
                onAdd={() => {}}
                onDecline={handleDeclineIncoming}
              />
            ))}
          </View>
        </View>
      )}

      {/* 3. My Friends Container (Matching Reference Image) */}
      <View
        style={[
          styles.myFriendsContainer,
          isLight && {
            backgroundColor: '#FFFFFF',
            borderColor: '#E2E6EF',
            shadowColor: 'rgba(0,0,0,0.06)',
          },
        ]}
      >
        {/* Header Row: Title with underline on left, count on right */}
        <View style={styles.headerRow}>
          <View style={styles.titleColumn}>
            <Text style={[styles.headerTitle, isLight && { color: '#172033' }]}>My Friends</Text>
            <LinearGradient
              colors={['#8B5CF6', '#EC4899']}
              end={{ x: 1, y: 0.5 }}
              start={{ x: 0, y: 0.5 }}
              style={styles.titleUnderline}
            />
          </View>

          <View style={styles.friendCountBox}>
            <Text style={[styles.friendCountText, isLight && { color: '#7138D4' }]}>
              {friends.length} Friends
            </Text>
            <Text style={styles.friendCountIcon}>👥</Text>
          </View>
        </View>

        {/* Friends List or Loading / Empty States */}
        {isLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator color="#A855F7" size="large" />
            <Text style={[styles.loadingText, isLight && { color: '#7138D4' }]}>
              Syncing leveler squad...
            </Text>
          </View>
        ) : isError ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>⚠️</Text>
            <Text style={styles.emptyTitle}>COULD NOT LOAD SQUAD</Text>
            <Text style={styles.emptySubtitle}>
              Unable to connect to the friend network. Please try again.
            </Text>
            {onRefresh && (
              <Pressable style={styles.retryBtn} onPress={onRefresh}>
                <Text style={styles.retryBtnText}>Retry Connection</Text>
              </Pressable>
            )}
          </View>
        ) : friends.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>👥</Text>
            <Text style={[styles.emptyTitle, isLight && { color: '#172033' }]}>
              NO FRIENDS CONNECTED
            </Text>
            <Text style={[styles.emptySubtitle, isLight && { color: '#536174' }]}>
              Search levelers above to send friend requests and build your squad!
            </Text>
          </View>
        ) : (
          <View style={styles.friendsList}>
            {friends.map((friend, index) => (
              <FriendRowItem
                key={friend.userId || `friend_${index}`}
                friend={friend}
                index={index}
                onMenuPress={(f) => {
                  setSelectedFriend(f);
                  setUnfriendModalVisible(true);
                }}
                onPress={() => {
                  if (friend.userId) {
                    router.push(`/(app)/profile/${friend.userId}?source=ranks`);
                  }
                }}
              />
            ))}
          </View>
        )}
      </View>

      {/* Unfriend Confirmation Modal */}
      <UnfriendConfirmationModal
        friend={selectedFriend}
        isLoading={isUnfriending}
        visible={unfriendModalVisible}
        onCancel={() => {
          setUnfriendModalVisible(false);
          setSelectedFriend(null);
        }}
        onConfirm={handleConfirmUnfriend}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  tabWrapper: {
    flex: 1,
  },
  incomingContainer: {
    backgroundColor: 'rgba(12, 7, 26, 0.95)',
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: 'rgba(16, 185, 129, 0.45)',
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 14,
    elevation: 6,
    padding: 16,
    marginBottom: 16,
  },
  incomingTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  incomingBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 10,
    backgroundColor: 'rgba(16, 185, 129, 0.2)',
    borderWidth: 1,
    borderColor: '#10B981',
  },
  incomingBadgeText: {
    color: '#34D399',
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  incomingUnderline: {
    width: 36,
    height: 3,
    borderRadius: 2,
    marginTop: 5,
  },
  incomingList: {
    marginTop: 4,
  },
  myFriendsContainer: {
    backgroundColor: 'rgba(12, 7, 26, 0.95)',
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: '#A855F7',
    shadowColor: '#A855F7',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 16,
    elevation: 8,
    padding: 16,
    marginBottom: 20,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  titleColumn: {
    alignItems: 'flex-start',
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
  titleUnderline: {
    width: 32,
    height: 3.5,
    borderRadius: 2,
    marginTop: 5,
  },
  friendCountBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  friendCountText: {
    color: '#D946EF',
    fontSize: 14.5,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  friendCountIcon: {
    fontSize: 15,
  },
  friendsList: {
    marginTop: 4,
  },
  loadingContainer: {
    paddingVertical: 36,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingText: {
    color: '#C084FC',
    fontSize: 13.5,
    fontWeight: '600',
  },
  emptyContainer: {
    paddingVertical: 36,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyIcon: {
    fontSize: 32,
    marginBottom: 10,
  },
  emptyTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginBottom: 6,
    textAlign: 'center',
  },
  emptySubtitle: {
    color: '#9CA3AF',
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
  },
  retryBtn: {
    marginTop: 14,
    paddingVertical: 9,
    paddingHorizontal: 18,
    borderRadius: 14,
    backgroundColor: '#7C3AED',
  },
  retryBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
