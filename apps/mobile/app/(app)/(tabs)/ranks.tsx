import { useState, useCallback, useMemo, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  FlatList,
  Pressable,
  TextInput,
  RefreshControl,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { useTheme } from '@/theme';

import { useBottomTabBarPadding } from '@/components/navigation/FloatingTabBar';
import { useAuthStore } from '@/store/auth.store';
import { useProfileIdentityStore } from '@/store/profileIdentity.store';
import { useProgressionStore } from '@/store/progression.store';
import { useProfileQueries } from '@/hooks/useProfileQueries';
import { resolveDisplayUsername } from '@/features/profile/utils/profileIdentity';
import { useDebounce } from '@/hooks/useDebounce';
import { CurrencyBalanceBar } from '@/features/progression/components/CurrencyBalanceBar';
import { interstitialAdManager } from '@/services/ads/InterstitialAdManager';
import {
  LeaderboardPodium,
  LeaderboardRow,
  CurrentUserRankCard,
  FriendsTabSection,
  LeaderboardUserActionModal,
  useGlobalLeaderboard,
  useFriendsLeaderboard,
  useUserLeaderboardRank,
} from '@/features/leaderboard';
import type { LeaderboardUser } from '@/db/repositories/supabase/ProgressionRepository';

type TabType = 'global' | 'friends';

function RuneGlyph() {
  return (
    <Svg height={14} viewBox="0 0 12 16" width={11}>
      <Path
        d="M 6 1 L 6 15 M 6 3 L 11 7 M 6 7 L 11 11 M 6 3 L 1 7 M 6 7 L 1 11"
        fill="none"
        stroke="#C084FC"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.8"
      />
    </Svg>
  );
}

function SettingsGearIcon({ size = 20, color = '#C084FC' }: { size?: number; color?: string }) {
  return (
    <Svg height={size} viewBox="0 0 24 24" width={size}>
      <Path
        d="M 12 15 A 3 3 0 1 0 12 9 A 3 3 0 1 0 12 15 Z"
        fill="none"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
      />
      <Path
        d="M 19.4 15 A 1.65 1.65 0 0 0 19.73 16.82 L 19.79 16.88 A 2 2 0 1 1 16.96 19.71 L 16.9 19.65 A 1.65 1.65 0 0 0 15.08 19.32 A 1.65 1.65 0 0 0 14 20.88 L 14 21 A 2 2 0 1 1 10 21 L 10 20.88 A 1.65 1.65 0 0 0 8.92 19.32 A 1.65 1.65 0 0 0 7.1 19.65 L 7.04 19.71 A 2 2 0 1 1 4.21 16.88 L 4.27 16.82 A 1.65 1.65 0 0 0 4.6 15 A 1.65 1.65 0 0 0 3.04 13.92 L 3 13.92 A 2 2 0 1 1 3 9.92 L 3.04 9.92 A 1.65 1.65 0 0 0 4.6 8.84 A 1.65 1.65 0 0 0 4.27 7.02 L 4.21 6.96 A 2 2 0 1 1 7.04 4.13 L 7.1 4.19 A 1.65 1.65 0 0 0 8.92 4.52 A 1.65 1.65 0 0 0 10 2.96 L 10 3 A 2 2 0 1 1 14 3 L 14 2.96 A 1.65 1.65 0 0 0 15.08 4.52 A 1.65 1.65 0 0 0 16.9 4.19 L 16.96 4.13 A 2 2 0 1 1 19.79 6.96 L 19.73 7.02 A 1.65 1.65 0 0 0 19.4 8.84 A 1.65 1.65 0 0 0 20.96 9.92 L 21 9.92 A 2 2 0 1 1 21 13.92 L 20.96 13.92 A 1.65 1.65 0 0 0 19.4 15 Z"
        fill="none"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
      />
    </Svg>
  );
}

export default function RanksScreen() {
  const insets = useSafeAreaInsets();
  const bottomPadding = useBottomTabBarPadding();
  const router = useRouter();
  const { colors, isLight } = useTheme();

  const { user: authUser } = useAuthStore();
  const cachedIdentity = useProfileIdentityStore((s) =>
    authUser?.id && s.identity?.userId === authUser.id ? s.identity : null,
  );
  const { profileData } = useProfileQueries();
  const { currentLevel, totalXp } = useProgressionStore();

  const [activeTab, setActiveTab] = useState<TabType>('global');
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearchQuery = useDebounce(searchQuery, 350);
  const [selectedGlobalUser, setSelectedGlobalUser] = useState<LeaderboardUser | null>(null);

  // Quietly preload interstitial inventory when Ranks is visited (never show on screen open)
  useEffect(() => {
    interstitialAdManager.preload();
  }, []);

  // TanStack Query for live authoritative global leaderboard (debounced to avoid network flooding)
  const {
    data: globalLeaderboard = [],
    isLoading: isLoadingGlobal,
    isError: isErrorGlobal,
    refetch: refetchGlobal,
    isRefetching: isRefetchingGlobal,
  } = useGlobalLeaderboard(activeTab !== 'friends' ? debouncedSearchQuery : undefined);

  // TanStack Query for live authoritative friends leaderboard (loaded lazily on Friends tab)
  const {
    data: friendsLeaderboard = [],
    isLoading: isLoadingFriends,
    isError: isErrorFriends,
    refetch: refetchFriends,
    isRefetching: isRefetchingFriends,
  } = useFriendsLeaderboard(authUser?.id, undefined, activeTab === 'friends');

  // TanStack Query for logged-in user's live rank position
  const { data: userRankData, refetch: refetchUserRank } = useUserLeaderboardRank(authUser?.id);

  const leaderboard = globalLeaderboard;
  const isLoading = isLoadingGlobal;
  const isError = isErrorGlobal;
  const isRefetching = activeTab === 'friends' ? isRefetchingFriends : isRefetchingGlobal;

  const handleRefresh = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (activeTab === 'friends') {
      refetchFriends();
    } else {
      refetchGlobal();
    }
    refetchUserRank();
  }, [activeTab, refetchGlobal, refetchFriends, refetchUserRank]);

  const handleTabChange = useCallback((tab: TabType) => {
    Haptics.selectionAsync().catch(() => {});
    setActiveTab(tab);
  }, []);

  const top3 = useMemo(() => leaderboard.slice(0, 3), [leaderboard]);
  const restUsers = useMemo(() => leaderboard.slice(3), [leaderboard]);

  const isSearching = activeTab !== 'friends' && searchQuery.trim().length > 0;

  const renderGlobalRow = useCallback(
    ({ item, index }: { item: LeaderboardUser; index: number }) => (
      <LeaderboardRow index={index} user={item} onPress={setSelectedGlobalUser} />
    ),
    [],
  );

  const globalListHeader = useMemo(() => {
    if (!isSearching && top3.length > 0) {
      return (
        <View style={{ marginBottom: 12 }}>
          <LeaderboardPodium top3={top3} onPressUser={setSelectedGlobalUser} />
        </View>
      );
    }
    return null;
  }, [isSearching, top3]);

  return (
    <View style={[styles.screen, isLight && { backgroundColor: colors.bg.void }]}>
      <StatusBar style={isLight ? 'dark' : 'light'} />

      {/* Top Header Section */}
      <View
        style={[
          styles.headerContainer,
          { paddingTop: insets.top + 8 },
          isLight && { backgroundColor: colors.bg.void, borderBottomColor: colors.border.subtle },
        ]}
      >
        {/* Back Button / Title */}
        <View style={styles.topNavRow}>
          <Pressable
            accessibilityLabel="Go back"
            accessibilityRole="button"
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={styles.backButton}
            onPress={() => {
              if (router.canGoBack()) {
                router.back();
              }
            }}
          >
            <Svg height={16} viewBox="0 0 10 18" width={10}>
              <Path
                d="M 9 1 L 1 9 L 9 17"
                fill="none"
                stroke="#C084FC"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2.4"
              />
            </Svg>
            <RuneGlyph />
            <Text style={[styles.headerLabel, isLight && { color: colors.text.primary }]}>
              RANKS
            </Text>
          </Pressable>

          <CurrencyBalanceBar compact />
        </View>

        {/* Large "Where you stand" Title */}
        <View style={styles.titleWrapper}>
          <Text style={[styles.largeTitle, isLight && { color: colors.text.primary }]}>
            Where you{' '}
            <Text
              style={[
                styles.standGradientText,
                isLight && { color: '#7138D4', textShadowColor: 'transparent' },
              ]}
            >
              stand
            </Text>
          </Text>
          <LinearGradient
            colors={['#8B5CF6', '#EC4899']}
            end={{ x: 1, y: 0.5 }}
            start={{ x: 0, y: 0.5 }}
            style={styles.titleUnderline}
          />
        </View>

        {/* Tabs and Settings Row */}
        <View style={styles.tabAndSettingsRow}>
          {/* Segmented Control Pill */}
          <View
            style={[
              styles.tabBar,
              isLight && { backgroundColor: '#E2E6EF', borderColor: '#CBD5E1' },
            ]}
          >
            {/* Global Tab */}
            <Pressable
              accessibilityLabel="Global leaderboard"
              accessibilityRole="tab"
              style={styles.tabBtn}
              onPress={() => handleTabChange('global')}
            >
              {activeTab === 'global' ? (
                <LinearGradient
                  colors={['#7C3AED', '#C026D3']}
                  end={{ x: 1, y: 0.5 }}
                  start={{ x: 0, y: 0.5 }}
                  style={styles.tabActiveGradient}
                >
                  <Text style={styles.tabIcon}>🌐</Text>
                  <Text style={styles.tabTextActive}>Global</Text>
                </LinearGradient>
              ) : (
                <View style={styles.tabInactive}>
                  <Text style={styles.tabIcon}>🌐</Text>
                  <Text style={[styles.tabTextInactive, isLight && { color: '#536174' }]}>
                    Global
                  </Text>
                </View>
              )}
            </Pressable>

            {/* Friends Tab */}
            <Pressable
              accessibilityLabel="Friends leaderboard"
              accessibilityRole="tab"
              style={styles.tabBtn}
              onPress={() => handleTabChange('friends')}
            >
              {activeTab === 'friends' ? (
                <LinearGradient
                  colors={['#7C3AED', '#C026D3']}
                  end={{ x: 1, y: 0.5 }}
                  start={{ x: 0, y: 0.5 }}
                  style={styles.tabActiveGradient}
                >
                  <Text style={styles.tabIcon}>👥</Text>
                  <Text style={styles.tabTextActive}>Friends</Text>
                </LinearGradient>
              ) : (
                <View style={styles.tabInactive}>
                  <Text style={styles.tabIcon}>👥</Text>
                  <Text style={[styles.tabTextInactive, isLight && { color: '#536174' }]}>
                    Friends
                  </Text>
                </View>
              )}
            </Pressable>
          </View>

          {/* Settings Circular Button */}
          <Pressable
            accessibilityLabel="Settings"
            accessibilityRole="button"
            style={[
              styles.settingsBtn,
              isLight && { backgroundColor: '#FFFFFF', borderColor: '#E2E6EF' },
            ]}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
              router.push('/(app)/profile/notifications');
            }}
          >
            <SettingsGearIcon color={isLight ? '#7138D4' : '#C084FC'} />
          </Pressable>
        </View>

        {/* Search Bar (Only shown on Global and My Rank; Friends tab has its own search bar inside) */}
        {activeTab !== 'friends' && (
          <View
            style={[
              styles.searchBox,
              isLight && { backgroundColor: '#FFFFFF', borderColor: '#E2E6EF' },
            ]}
          >
            <Text style={styles.searchIcon}>🔍</Text>
            <TextInput
              autoCapitalize="none"
              autoCorrect={false}
              clearButtonMode="while-editing"
              placeholder="Search levelers by username..."
              placeholderTextColor={isLight ? '#78869A' : '#71717A'}
              style={[styles.searchInput, isLight && { color: '#172033' }]}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {isSearching && (
              <Pressable
                accessibilityLabel="Clear search"
                accessibilityRole="button"
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                style={styles.clearBtn}
                onPress={() => setSearchQuery('')}
              >
                <Text style={[styles.clearBtnText, isLight && { color: '#536174' }]}>✕</Text>
              </Pressable>
            )}
          </View>
        )}
      </View>

      {/* Main Scroll Content with Keyboard Support */}
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardAvoid}
      >
        {activeTab === 'friends' ? (
          <ScrollView
            contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomPadding + 24 }]}
            keyboardDismissMode="on-drag"
            keyboardShouldPersistTaps="handled"
            refreshControl={
              <RefreshControl
                colors={['#A855F7']}
                refreshing={isRefetching}
                tintColor="#A855F7"
                onRefresh={handleRefresh}
              />
            }
            showsVerticalScrollIndicator={false}
          >
            <FriendsTabSection
              friends={friendsLeaderboard}
              isError={isErrorFriends}
              isLoading={isLoadingFriends}
              onRefresh={handleRefresh}
            />
          </ScrollView>
        ) : isLoading && !isRefetching ? (
          /* Loading State */
          <View style={styles.loadingContainer}>
            <ActivityIndicator color={isLight ? '#7138D4' : '#A855F7'} size="large" />
            <Text style={[styles.loadingText, isLight && { color: '#7138D4' }]}>
              Syncing leveler rankings...
            </Text>
          </View>
        ) : isError ? (
          /* Error State */
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>⚠️</Text>
            <Text style={[styles.emptyTitle, isLight && { color: colors.text.primary }]}>
              FAILED TO LOAD RANKS
            </Text>
            <Text style={[styles.emptySubtitle, isLight && { color: colors.text.secondary }]}>
              Could not retrieve real ranking data from the server.
            </Text>
            <Pressable accessibilityRole="button" style={styles.retryBtn} onPress={handleRefresh}>
              <Text style={styles.retryBtnText}>Retry Connection</Text>
            </Pressable>
          </View>
        ) : leaderboard.length === 0 ? (
          /* Empty State */
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>⚔️</Text>
            <Text style={styles.emptyTitle}>
              {isSearching ? 'NO LEVELERS FOUND' : 'NO ACTIVE LEVELERS YET'}
            </Text>
            <Text style={styles.emptySubtitle}>
              {isSearching
                ? `No leveler matches "${searchQuery}". Try a different username.`
                : 'Complete training missions to climb the global rankings.'}
            </Text>
          </View>
        ) : (
          /* Virtualized Global Leaderboard List */
          <FlatList
            ListHeaderComponent={globalListHeader}
            contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomPadding + 76 }]}
            data={isSearching ? leaderboard : restUsers}
            initialNumToRender={10}
            keyExtractor={(item) => item.userId}
            keyboardDismissMode="on-drag"
            keyboardShouldPersistTaps="handled"
            maxToRenderPerBatch={10}
            refreshControl={
              <RefreshControl
                colors={['#A855F7']}
                refreshing={isRefetching}
                tintColor="#A855F7"
                onRefresh={handleRefresh}
              />
            }
            removeClippedSubviews={Platform.OS === 'android'}
            renderItem={renderGlobalRow}
            showsVerticalScrollIndicator={false}
            windowSize={5}
          />
        )}
      </KeyboardAvoidingView>

      {/* Floating Bottom Compact "My Rank" Card (Only shown on Global / My Rank) */}
      {activeTab !== 'friends' && (
        <View
          pointerEvents="box-none"
          style={[styles.bottomCardWrapper, { bottom: bottomPadding + 6 }]}
        >
          <CurrentUserRankCard
            currentLevel={currentLevel}
            fallbackAvatar={
              profileData?.profile?.avatar_url ||
              cachedIdentity?.avatarUrl ||
              authUser?.user_metadata?.avatar_url
            }
            fallbackUsername={resolveDisplayUsername({
              profile: profileData?.profile,
              authUser,
              cached: cachedIdentity,
              defaultFallback: 'You',
            })}
            totalXp={totalXp}
            user={userRankData ?? null}
          />
        </View>
      )}

      {/* Premium Leveler Action Modal for Global Leaderboard Taps */}
      <LeaderboardUserActionModal
        user={selectedGlobalUser}
        visible={Boolean(selectedGlobalUser)}
        onClose={() => setSelectedGlobalUser(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#05030B',
  },
  keyboardAvoid: {
    flex: 1,
  },
  headerContainer: {
    paddingHorizontal: 16,
    backgroundColor: '#05030B',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.05)',
    zIndex: 10,
  },
  topNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerLabel: {
    color: '#E2E8F0',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 2.2,
    textTransform: 'uppercase',
  },
  titleWrapper: {
    marginTop: 2,
    marginBottom: 14,
  },
  largeTitle: {
    color: '#FFFFFF',
    fontSize: 30,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
  standGradientText: {
    color: '#D946EF',
    textShadowColor: 'rgba(217, 70, 239, 0.65)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 10,
  },
  titleUnderline: {
    width: 44,
    height: 4,
    borderRadius: 2,
    marginTop: 6,
  },
  tabAndSettingsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 10,
  },
  tabBar: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: '#110A24',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.22)',
    padding: 3,
    height: 44,
  },
  tabBtn: {
    flex: 1,
    height: '100%',
    borderRadius: 20,
    overflow: 'hidden',
  },
  tabActiveGradient: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
    shadowColor: '#8B5CF6',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.5,
    shadowRadius: 8,
    elevation: 4,
  },
  tabInactive: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabDivider: {
    width: 1,
    height: 16,
    alignSelf: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
  },
  tabIcon: {
    fontSize: 13,
    marginRight: 4,
  },
  tabTextActive: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
  tabTextInactive: {
    color: '#9CA3AF',
    fontSize: 12.5,
    fontWeight: '600',
  },
  settingsBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#130C29',
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#8B5CF6',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 3,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(19, 13, 38, 0.85)',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.25)',
    paddingHorizontal: 14,
    height: 42,
    marginBottom: 12,
  },
  searchIcon: {
    fontSize: 13,
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 13,
    paddingVertical: 0,
  },
  clearBtn: {
    padding: 4,
  },
  clearBtnText: {
    color: '#9CA3AF',
    fontSize: 13,
    fontWeight: '700',
  },
  scrollContent: {
    paddingHorizontal: 14,
    paddingTop: 8,
  },
  listContainer: {
    marginTop: 8,
  },
  bottomCardWrapper: {
    position: 'absolute',
    left: 12,
    right: 12,
    zIndex: 20,
  },
  loadingContainer: {
    paddingVertical: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    color: '#C084FC',
    fontSize: 14,
    fontWeight: '600',
    marginTop: 12,
  },
  emptyContainer: {
    paddingVertical: 50,
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyIcon: {
    fontSize: 44,
    marginBottom: 16,
  },
  emptyTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: 1,
    textAlign: 'center',
    marginBottom: 8,
  },
  emptySubtitle: {
    color: '#9CA3AF',
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    marginBottom: 18,
  },
  exploreBtn: {
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 14,
    backgroundColor: '#7C3AED',
    shadowColor: '#8B5CF6',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.5,
    shadowRadius: 8,
    elevation: 4,
  },
  exploreBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
  },
  retryBtn: {
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 12,
    backgroundColor: '#7C3AED',
  },
  retryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});
