import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  Pressable,
  ActivityIndicator,
  Alert,
  Keyboard,
} from 'react-native';
import * as Haptics from 'expo-haptics';

import { useAuthStore } from '@/store/auth.store';
import { useTheme } from '@theme';
import {
  useSearchHunters,
  useUserFriendships,
  useSendFriendRequest,
  useAcceptFriendRequest,
  useDeclineFriendRequest,
} from '../hooks/useFriendSearch';
import { FriendSearchResultCard, type FriendshipState } from './FriendSearchResultCard';

export function FriendSearchSection() {
  const { isLight } = useTheme();
  const { user: authUser } = useAuthStore();
  const currentUserId = authUser?.id;

  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [optimisticStates, setOptimisticStates] = useState<Record<string, FriendshipState>>({});
  const [isFocused, setIsFocused] = useState(false);
  const inputRef = useRef<TextInput>(null);

  // 300ms debounce
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
    }, 300);
    return () => clearTimeout(handler);
  }, [searchInput]);

  // Queries
  const {
    data: searchResults = [],
    isLoading: isSearchLoading,
    isError: isSearchError,
  } = useSearchHunters(debouncedQuery, currentUserId);

  const { data: userFriendships = [] } = useUserFriendships(currentUserId);

  // Mutations
  const sendRequestMutation = useSendFriendRequest();
  const acceptRequestMutation = useAcceptFriendRequest();
  const declineRequestMutation = useDeclineFriendRequest();

  // Map each search result to its friendship status
  const resultsWithState = useMemo(() => {
    if (!debouncedQuery) return [];

    return searchResults.map(
      (user): { user: typeof user; state: FriendshipState; requestId?: string | undefined } => {
        // 1. Check optimistic state first
        const opt = optimisticStates[user.userId];
        if (opt) {
          return {
            user,
            state: opt,
            requestId: undefined,
          };
        }

        // 2. Check if it's the current user
        if (currentUserId && user.userId === currentUserId) {
          return {
            user,
            state: 'self',
            requestId: undefined,
          };
        }

        // 3. Find friendship record in Supabase
        const friendship = userFriendships.find(
          (f) =>
            (f.user_id === currentUserId && f.friend_id === user.userId) ||
            (f.friend_id === currentUserId && f.user_id === user.userId),
        );

        if (!friendship) {
          return {
            user,
            state: 'none' as FriendshipState,
            requestId: undefined,
          };
        }

        if (friendship.status === 'accepted') {
          return {
            user,
            state: 'friends' as FriendshipState,
            requestId: friendship.id,
          };
        }

        if (friendship.status === 'pending') {
          // Did current user send it or receive it?
          if (friendship.user_id === currentUserId) {
            return {
              user,
              state: 'pending' as FriendshipState,
              requestId: friendship.id,
            };
          } else {
            return {
              user,
              state: 'incoming' as FriendshipState,
              requestId: friendship.id,
            };
          }
        }

        return {
          user,
          state: 'self' as FriendshipState,
          requestId: undefined,
        };
      },
    );
  }, [debouncedQuery, searchResults, userFriendships, optimisticStates, currentUserId]);

  const handleAddFriend = async (targetUserId: string) => {
    if (!currentUserId) {
      Alert.alert('Authentication Required', 'Please log in to add friends.');
      return;
    }
    if (targetUserId === currentUserId) {
      Alert.alert('Invalid Action', 'You cannot add yourself as a friend.');
      return;
    }

    setActionLoadingId(targetUserId);
    setOptimisticStates((prev) => ({ ...prev, [targetUserId]: 'pending' }));

    try {
      await sendRequestMutation.mutateAsync({
        userId: currentUserId,
        targetUserId,
      });
    } catch (err: unknown) {
      // Rollback optimistic update
      setOptimisticStates((prev) => {
        const copy = { ...prev };
        delete copy[targetUserId];
        return copy;
      });
      const msg = err instanceof Error ? err.message : 'Could not send friend request.';
      Alert.alert('Friend Request Failed', msg);
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleAcceptFriend = async (requestId: string, targetUserId: string) => {
    if (!currentUserId) return;

    setActionLoadingId(targetUserId);
    setOptimisticStates((prev) => ({ ...prev, [targetUserId]: 'friends' }));

    try {
      await acceptRequestMutation.mutateAsync({
        requestId,
        userId: currentUserId,
      });
    } catch (err: unknown) {
      // Rollback optimistic update
      setOptimisticStates((prev) => {
        const copy = { ...prev };
        delete copy[targetUserId];
        return copy;
      });
      const msg = err instanceof Error ? err.message : 'Could not accept friend request.';
      Alert.alert('Action Failed', msg);
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleDeclineFriend = async (requestId: string, targetUserId: string) => {
    if (!currentUserId) return;

    setActionLoadingId(targetUserId);
    setOptimisticStates((prev) => ({ ...prev, [targetUserId]: 'none' }));

    try {
      await declineRequestMutation.mutateAsync({
        requestId,
        userId: currentUserId,
      });
    } catch (err: unknown) {
      // Rollback optimistic update
      setOptimisticStates((prev) => {
        const copy = { ...prev };
        delete copy[targetUserId];
        return copy;
      });
      const msg = err instanceof Error ? err.message : 'Could not decline friend request.';
      Alert.alert('Action Failed', msg);
    } finally {
      setActionLoadingId(null);
    }
  };

  const isSearching = debouncedQuery.length > 0;

  return (
    <View
      style={[
        styles.outerCard,
        isLight && {
          backgroundColor: '#FFFFFF',
          borderColor: '#E2E6EF',
          shadowColor: 'rgba(0,0,0,0.06)',
        },
      ]}
    >
      {/* Top Search Field Container */}
      <Pressable
        accessibilityLabel="Search levelers input"
        accessibilityRole="search"
        style={[
          styles.searchInputWrapper,
          isLight && { backgroundColor: '#F6F7FB', borderColor: '#E2E6EF' },
          isFocused && styles.searchInputWrapperFocused,
          isFocused &&
            isLight && { borderColor: '#7138D4', shadowColor: 'rgba(113, 56, 212, 0.2)' },
        ]}
        onPress={() => {
          inputRef.current?.focus();
        }}
      >
        <Text
          style={styles.searchIcon}
          onPress={() => {
            inputRef.current?.focus();
          }}
        >
          🔍
        </Text>
        <TextInput
          ref={inputRef}
          autoCapitalize="none"
          autoCorrect={false}
          clearButtonMode="never"
          placeholder="Search levelers by username..."
          placeholderTextColor="#71717A"
          showSoftInputOnFocus={true}
          style={[styles.searchInput, isLight && { color: '#172033' }]}
          value={searchInput}
          onBlur={() => setIsFocused(false)}
          onChangeText={setSearchInput}
          onFocus={() => setIsFocused(true)}
        />
        {searchInput.length > 0 && (
          <Pressable
            accessibilityLabel="Clear search input"
            accessibilityRole="button"
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={styles.clearBtn}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
              setSearchInput('');
              setDebouncedQuery('');
              Keyboard.dismiss();
            }}
          >
            <View style={[styles.clearBtnCircle, isLight && { backgroundColor: '#E2E6EF' }]}>
              <Text style={[styles.clearBtnText, isLight && { color: '#536174' }]}>✕</Text>
            </View>
          </Pressable>
        )}
      </Pressable>

      {/* Results / Feedback Section */}
      {isSearching && (
        <View style={styles.resultsArea}>
          {isSearchLoading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator color="#C084FC" size="small" />
              <Text style={[styles.loadingText, isLight && { color: '#7138D4' }]}>
                Searching levelers...
              </Text>
            </View>
          ) : isSearchError ? (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyIcon}>⚠️</Text>
              <Text style={[styles.emptyText, isLight && { color: '#536174' }]}>
                Failed to search levelers. Please try again.
              </Text>
            </View>
          ) : resultsWithState.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyIcon}>🔍</Text>
              <Text style={[styles.emptyTitle, isLight && { color: '#172033' }]}>
                NO LEVELERS FOUND
              </Text>
              <Text style={styles.emptyText}>
                No leveler matches &ldquo;{debouncedQuery}&rdquo;. Try another username.
              </Text>
            </View>
          ) : (
            <View style={styles.resultsList}>
              {resultsWithState.map((item, index) => (
                <FriendSearchResultCard
                  key={item.user.userId}
                  isActionLoading={actionLoadingId === item.user.userId}
                  isHighlighted={index === 0}
                  requestId={item.requestId}
                  state={item.state}
                  user={item.user}
                  onAccept={handleAcceptFriend}
                  onAdd={handleAddFriend}
                  onDecline={handleDeclineFriend}
                />
              ))}
            </View>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  outerCard: {
    backgroundColor: 'rgba(12, 7, 26, 0.95)',
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: '#A855F7',
    shadowColor: '#A855F7',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 16,
    elevation: 8,
    padding: 14,
    marginBottom: 16,
  },
  searchInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(25, 14, 48, 0.9)',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(168, 85, 247, 0.4)',
    height: 46,
    paddingHorizontal: 14,
  },
  searchInputWrapperFocused: {
    borderColor: '#C084FC',
    borderWidth: 1.5,
    shadowColor: '#C084FC',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 8,
    elevation: 4,
  },
  searchIcon: {
    fontSize: 15,
    marginRight: 10,
  },
  searchInput: {
    flex: 1,
    height: 46,
    color: '#FFFFFF',
    fontSize: 14,
    paddingVertical: 0,
  },
  clearBtn: {
    padding: 2,
  },
  clearBtnCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearBtnText: {
    color: '#E2E8F0',
    fontSize: 11,
    fontWeight: '800',
  },
  resultsArea: {
    marginTop: 12,
  },
  resultsList: {
    paddingTop: 4,
  },
  loadingContainer: {
    paddingVertical: 24,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  loadingText: {
    color: '#C084FC',
    fontSize: 13,
    fontWeight: '600',
  },
  emptyContainer: {
    paddingVertical: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyIcon: {
    fontSize: 24,
    marginBottom: 6,
  },
  emptyTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginBottom: 4,
  },
  emptyText: {
    color: '#9CA3AF',
    fontSize: 12.5,
    textAlign: 'center',
  },
});
