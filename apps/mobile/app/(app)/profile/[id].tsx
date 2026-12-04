import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  ActivityIndicator,
  Image,
  BackHandler,
  Alert,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { ChevronLeft, UserPlus, UserCheck, Shield, Award, Zap } from 'lucide-react-native';
import { GlassCard } from '@/components/ui/GlassCard';
import { colors, fontFamily, radius, spacing, useTheme } from '@theme';
import { useSocialStore } from '@/store/social.store';
import { repositories } from '@/db/repositories';
import { useAuthStore } from '@/store/auth.store';
import { AvatarAssets } from '@/store/avatar.store';
import { interstitialAdManager } from '@/services/ads/InterstitialAdManager';

const MIN_PROFILE_INSPECTION_MS = 3000;

export default function PublicProfileScreen() {
  const { id, source } = useLocalSearchParams<{ id?: string; source?: string }>();
  const router = useRouter();
  const enteredAtRef = useRef<number>(0);
  const completedSocialActionRef = useRef<boolean>(false);
  const isReturningRef = useRef<boolean>(false);

  useEffect(() => {
    enteredAtRef.current = Date.now();
  }, []);
  const { sendFriendRequest, followUser, unfollowUser } = useSocialStore();
  const currentUser = useAuthStore((s) => s.user);

  const [isFollowing, setIsFollowing] = useState(false);
  const [friendStatus, setFriendStatus] = useState<'none' | 'pending' | 'friends'>('none');
  const [loading, setLoading] = useState(false);

  const [userData, setUserData] = useState<any>(null);
  const [fetching, setFetching] = useState(true);
  const [isPrivateProfile, setIsPrivateProfile] = useState(false);

  const { isLight } = useTheme();
  const isOwnProfile = currentUser?.id === id;

  useEffect(() => {
    async function loadUser() {
      if (!id || typeof id !== 'string') return;
      setFetching(true);
      setIsPrivateProfile(false);
      try {
        const [profileRes, progRes, statsRes, avatarRes] = await Promise.all([
          repositories.profiles.getProfile(id),
          repositories.progression.getProgression(id),
          repositories.progression.getUserGlobalRank(id),
          repositories.avatar.getAvatarConfig(id),
        ]);

        if (profileRes.success && progRes.success) {
          const profile = profileRes.data;

          if (!isOwnProfile && profile.hide_profile_from_friends && currentUser?.id) {
            const friendRes = await repositories.social.getUserFriendships(currentUser.id);
            const isFriend =
              friendRes.success &&
              friendRes.data.some(
                (f) =>
                  ((f.user_id === currentUser.id && f.friend_id === id) ||
                    (f.friend_id === currentUser.id && f.user_id === id)) &&
                  f.status === 'accepted',
              );
            if (isFriend) {
              setIsPrivateProfile(true);
              setFetching(false);
              return;
            }
          }
          const prog = progRes.data;
          const stats = statsRes.success && statsRes.data ? statsRes.data : null;
          const avatarCfg: any = avatarRes.success && avatarRes.data ? avatarRes.data : {};

          const baseModel = avatarCfg.base_model === 'female' ? 'female' : 'male';
          const stageLevel = [100, 75, 50, 25, 10, 1].find((t) => prog.current_level >= t) || 1;
          const validStage = [1, 10, 25, 50, 75, 100].includes(stageLevel) ? stageLevel : 1;
          const avatarSource = (AvatarAssets as any)[baseModel][validStage];

          setUserData({
            username: profile.username || 'Leveler',
            displayName: profile.display_name || profile.username || 'Leveler',
            bio: profile.bio || null,
            level: prog.current_level || 1,
            totalXp: prog.total_xp || 0,
            levelerRank: stats?.tier || 'Unranked',
            percentile: stats?.percentile || 0,
            avatarSource,
            followersCount: 0,
            followingCount: 0,
            friendsCount: 0,
          });
        }
      } catch (err) {
        console.error('Error fetching public profile:', err);
      } finally {
        setFetching(false);
      }
    }
    loadUser();
  }, [id]);

  const handleFollowToggle = async () => {
    if (!currentUser || !id || typeof id !== 'string') return;
    setLoading(true);
    try {
      if (isFollowing) {
        await unfollowUser(currentUser.id, id);
        setIsFollowing(false);
      } else {
        await followUser(currentUser.id, id);
        setIsFollowing(true);
      }
      completedSocialActionRef.current = true;
    } catch (err) {
      Alert.alert(
        'Action Failed',
        err instanceof Error ? err.message : 'Unable to update follow status. Please try again.',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleAddFriend = async () => {
    if (!currentUser || !id || typeof id !== 'string') return;
    setLoading(true);
    try {
      const sent = await sendFriendRequest(currentUser.id, id);
      if (!sent) {
        throw new Error('Unable to send friend request. Please try again.');
      }
      setFriendStatus('pending');
      completedSocialActionRef.current = true;
    } catch (err) {
      Alert.alert(
        'Action Failed',
        err instanceof Error ? err.message : 'Unable to send friend request. Please try again.',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleBackToPrevious = useCallback(() => {
    if (isReturningRef.current) return;
    isReturningRef.current = true;
    const elapsedMs = Date.now() - enteredAtRef.current;
    const isQualifiedRanksTransition =
      source === 'ranks' &&
      (completedSocialActionRef.current || elapsedMs >= MIN_PROFILE_INSPECTION_MS);

    if (isQualifiedRanksTransition) {
      interstitialAdManager.maybeShowAndContinue('rank_friend_profile_exit', () => {
        router.back();
      });
    } else {
      router.back();
    }
  }, [router, source]);

  useEffect(() => {
    if (source !== 'ranks') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      handleBackToPrevious();
      return true;
    });
    return () => sub.remove();
  }, [handleBackToPrevious, source]);

  return (
    <>
      <StatusBar style={isLight ? 'dark' : 'light'} />
      <View style={[styles.screen, isLight && { backgroundColor: '#F6F7FB' }]}>
        {/* Header */}
        <Animated.View
          entering={FadeInDown.duration(400)}
          style={[styles.header, isLight && { borderBottomColor: '#E2E6EF' }]}
        >
          <Pressable style={styles.backBtn} onPress={handleBackToPrevious}>
            <ChevronLeft color={isLight ? '#7138D4' : colors.purple[300]} size={24} />
          </Pressable>
          <Text style={[styles.headerTitle, isLight && { color: '#172033' }]}>LEVELER PROFILE</Text>
        </Animated.View>

        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {fetching ? (
            <ActivityIndicator color={colors.purple[400]} size="large" style={{ marginTop: 40 }} />
          ) : isPrivateProfile ? (
            <Animated.View entering={FadeInDown.delay(100).duration(400)}>
              <GlassCard style={styles.privateCard}>
                <View style={styles.privateShieldCircle}>
                  <Shield color="#C084FC" size={38} />
                </View>
                <Text style={[styles.privateTitle, isLight && { color: '#172033' }]}>
                  Profile Hidden
                </Text>
                <Text style={[styles.privateSubtitle, isLight && { color: '#536174' }]}>
                  This leveler has chosen to hide their profile from their friends.
                </Text>
              </GlassCard>
            </Animated.View>
          ) : userData ? (
            <Animated.View entering={FadeInDown.delay(100).duration(400)}>
              <GlassCard style={styles.profileCard}>
                <View style={styles.avatarCircle}>
                  <Image
                    resizeMode="cover"
                    source={userData.avatarSource}
                    style={styles.avatarImg}
                  />
                </View>

                <Text style={[styles.username, isLight && { color: '#172033' }]}>
                  {userData.displayName}
                </Text>
                <Text style={[styles.userHandle, isLight && { color: '#78869A' }]}>
                  @{userData.username}
                </Text>

                {userData.bio ? (
                  <Text style={[styles.bioText, isLight && { color: '#536174' }]}>
                    {userData.bio}
                  </Text>
                ) : null}

                <View style={styles.rankBadge}>
                  <Shield color="#A855F7" size={14} />
                  <Text style={styles.rankBadgeText}>
                    LV.{userData.level} • {userData.levelerRank.toUpperCase()}
                  </Text>
                </View>

                {/* Quick Stats */}
                <View
                  style={[
                    styles.quickStatsRow,
                    isLight && { backgroundColor: '#F6F7FB', borderColor: '#E2E6EF' },
                  ]}
                >
                  <View style={styles.quickStat}>
                    <Zap color="#FBBF24" size={16} />
                    <Text style={[styles.quickStatValue, isLight && { color: '#172033' }]}>
                      {userData.totalXp.toLocaleString()} XP
                    </Text>
                  </View>
                  <View style={[styles.statDivider, isLight && { backgroundColor: '#E2E6EF' }]} />
                  <View style={styles.quickStat}>
                    <Award color="#A855F7" size={16} />
                    <Text style={styles.quickStatValue}>{userData.levelerRank}</Text>
                  </View>
                </View>

                {/* Action Buttons (Hidden if viewing self) */}
                {!isOwnProfile && currentUser && (
                  <View style={styles.actionRow}>
                    <Pressable
                      disabled={loading}
                      style={[
                        styles.actionBtn,
                        isLight && { backgroundColor: '#7138D4' },
                        isFollowing && styles.actionBtnActive,
                        isFollowing &&
                          isLight && { backgroundColor: '#E2E6EF', borderColor: '#CBD5E1' },
                      ]}
                      onPress={handleFollowToggle}
                    >
                      {isFollowing ? (
                        <UserCheck color={colors.purple[300]} size={16} />
                      ) : (
                        <UserPlus color="#FFFFFF" size={16} />
                      )}
                      <Text
                        style={[
                          styles.actionBtnText,
                          isFollowing && styles.actionBtnTextActive,
                          isFollowing && isLight && { color: '#536174' },
                        ]}
                      >
                        {isFollowing ? 'Following' : 'Follow'}
                      </Text>
                    </Pressable>

                    <Pressable
                      disabled={loading || friendStatus !== 'none'}
                      style={[
                        styles.actionBtn,
                        isLight && { backgroundColor: '#7138D4' },
                        friendStatus !== 'none' && styles.actionBtnActive,
                        friendStatus !== 'none' &&
                          isLight && { backgroundColor: '#E2E6EF', borderColor: '#CBD5E1' },
                      ]}
                      onPress={handleAddFriend}
                    >
                      <Text
                        style={[
                          styles.actionBtnText,
                          friendStatus !== 'none' && styles.actionBtnTextActive,
                        ]}
                      >
                        {friendStatus === 'friends'
                          ? 'Friends'
                          : friendStatus === 'pending'
                            ? 'Requested'
                            : 'Add Friend'}
                      </Text>
                    </Pressable>
                  </View>
                )}

                {isOwnProfile && (
                  <Pressable
                    style={[styles.ownProfileBtn, isLight && { backgroundColor: '#F1F5F9' }]}
                    onPress={() => router.push('/(app)/(tabs)/profile')}
                  >
                    <Text style={[styles.ownProfileBtnText, isLight && { color: '#536174' }]}>
                      View Full My Profile
                    </Text>
                  </Pressable>
                )}
              </GlassCard>
            </Animated.View>
          ) : (
            <Text style={{ color: colors.text.muted, textAlign: 'center', marginTop: 40 }}>
              Leveler profile not found.
            </Text>
          )}
        </ScrollView>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg.void,
  },
  header: {
    paddingHorizontal: spacing.screenHorizontal,
    paddingTop: 56,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
    flexDirection: 'row',
    alignItems: 'center',
  },
  backBtn: {
    padding: 6,
    marginRight: 12,
  },
  headerTitle: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 22,
    color: colors.text.primary,
    letterSpacing: 2,
  },
  content: {
    padding: spacing.screenHorizontal,
  },
  profileCard: {
    padding: 24,
    alignItems: 'center',
    marginBottom: 24,
  },
  avatarCircle: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: 'rgba(139, 60, 247, 0.15)',
    borderWidth: 2,
    borderColor: colors.purple[400],
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  avatarImg: {
    width: '100%',
    height: '100%',
  },
  username: {
    fontFamily: fontFamily.exo2.bold,
    fontSize: 22,
    color: colors.text.primary,
    marginBottom: 2,
  },
  userHandle: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 13,
    color: colors.text.muted,
    marginBottom: 8,
  },
  bioText: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.7)',
    textAlign: 'center',
    paddingHorizontal: 12,
    marginBottom: 14,
  },
  rankBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(168, 85, 247, 0.12)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(168, 85, 247, 0.3)',
    marginBottom: 20,
  },
  rankBadgeText: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 12,
    color: colors.purple[300],
    letterSpacing: 1,
  },
  quickStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    width: '100%',
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderRadius: 12,
    paddingVertical: 12,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  quickStat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  quickStatValue: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 14,
    color: '#FFFFFF',
  },
  statDivider: {
    width: 1,
    height: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: radius.md,
    backgroundColor: colors.purple[500],
  },
  actionBtnActive: {
    backgroundColor: 'rgba(139, 60, 247, 0.15)',
    borderWidth: 1,
    borderColor: colors.purple[500],
  },
  actionBtnText: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 13,
    color: colors.text.primary,
  },
  actionBtnTextActive: {
    color: colors.purple[300],
  },
  ownProfileBtn: {
    width: '100%',
    paddingVertical: 12,
    borderRadius: radius.md,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
  },
  ownProfileBtnText: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 13,
    color: '#FFFFFF',
  },
  privateCard: {
    padding: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
    borderRadius: radius.lg,
  },
  privateShieldCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: 'rgba(124, 58, 237, 0.15)',
    borderWidth: 1.5,
    borderColor: 'rgba(168, 85, 247, 0.4)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  privateTitle: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 18,
    color: '#FFFFFF',
    marginBottom: 8,
    textAlign: 'center',
    includeFontPadding: false,
  },
  privateSubtitle: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 13,
    color: colors.text.secondary,
    textAlign: 'center',
    lineHeight: 18,
    includeFontPadding: false,
  },
});
