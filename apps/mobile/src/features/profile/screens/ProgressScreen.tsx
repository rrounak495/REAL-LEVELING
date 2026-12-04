import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ChevronLeft,
  ChevronRight,
  Settings,
  Zap,
  Target,
  Flame,
  Trophy,
  Crown,
  Map,
  TrendingUp,
  Flag,
  CircleCheck,
  Award,
} from 'lucide-react-native';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useTranslation } from 'react-i18next';

import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/store/auth.store';
import { useProgressionStore, getXpRequiredForNextLevel } from '@/store/progression.store';
import { useDashboardStore } from '@/store/dashboard.store';
import { useProfileQueries } from '@/hooks/useProfileQueries';
import {
  useRewardsHistoryInfiniteQuery,
  useTodayProgressQuery,
  useChapterProgressQuery,
} from '@/hooks/useProgressQueries';
import { fontFamily, useTheme } from '@/theme';
import { ProgressTrophyIllustration } from '../components/ProgressTrophyIllustration';
import { JourneyMountainIllustration } from '../components/JourneyMountainIllustration';

function formatHeaderDate(d: Date = new Date()): string {
  const day = d.getDate();
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sept',
    'Oct',
    'Nov',
    'Dec',
  ];
  return `${day} ${months[d.getMonth()]} ${d.getFullYear()}`;
}

function formatHistoryDate(isoString: string): string {
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return isoString;
    const day = d.getDate();
    const months = [
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sept',
      'Oct',
      'Nov',
      'Dec',
    ];
    const hours = d.getHours().toString().padStart(2, '0');
    const minutes = d.getMinutes().toString().padStart(2, '0');
    return `${day} ${months[d.getMonth()]} ${d.getFullYear()}, ${hours}:${minutes}`;
  } catch {
    return isoString;
  }
}

function mapSourceToUI(source: string, t: any): string {
  const map: Record<string, string> = {
    personal_task: t('progress.sourcePersonalTask', 'Personal Task'),
    custom_task: t('progress.sourcePersonalTask', 'Personal Task'),
    mission: t('progress.sourceMission', 'Mission'),
    daily_mission: t('progress.sourceMission', 'Mission'),
    daily_login: t('progress.sourceDailyLogin', 'Daily Login'),
    task_completed: t('progress.sourceTaskCompleted', 'Task Completed'),
    compulsory_task: t('progress.sourceTaskCompleted', 'Task Completed'),
    achievement: t('progress.sourceAchievement', 'Achievement'),
    streak: t('progress.sourceStreakBonus', 'Streak Bonus'),
    streak_bonus: t('progress.sourceStreakBonus', 'Streak Bonus'),
    quest: t('progress.sourceQuest', 'Quest Completion'),
  };
  return map[source] || source.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase());
}

function getSourceIcon(source: string) {
  switch (source) {
    case 'personal_task':
    case 'custom_task':
      return {
        icon: <Zap color="#FBBF24" size={18} />,
        bg: 'rgba(251, 191, 36, 0.15)',
      };
    case 'mission':
    case 'daily_mission':
      return {
        icon: <Flag color="#C084FC" size={18} />,
        bg: 'rgba(168, 85, 247, 0.18)',
      };
    case 'daily_login':
      return {
        icon: <Zap color="#FBBF24" size={18} />,
        bg: 'rgba(251, 191, 36, 0.15)',
      };
    case 'task_completed':
    case 'compulsory_task':
      return {
        icon: <CircleCheck color="#818CF8" size={18} />,
        bg: 'rgba(99, 102, 241, 0.18)',
      };
    case 'streak':
    case 'streak_bonus':
      return {
        icon: <Flame color="#FB923C" size={18} />,
        bg: 'rgba(249, 115, 22, 0.18)',
      };
    case 'achievement':
      return {
        icon: <Award color="#F59E0B" size={18} />,
        bg: 'rgba(245, 158, 11, 0.18)',
      };
    default:
      return {
        icon: <Zap color="#FBBF24" size={18} />,
        bg: 'rgba(251, 191, 36, 0.15)',
      };
  }
}

export function ProgressScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { t } = useTranslation();
  const { isLight } = useTheme();

  const { totalXp, currentLevel } = useProgressionStore();
  const { streakState } = useDashboardStore();
  const { profileData, refetchProfile } = useProfileQueries();

  const {
    data: todayData,
    isLoading: todayLoading,
    refetch: refetchToday,
  } = useTodayProgressQuery();
  const {
    data: chapterData,
    isLoading: chapterLoading,
    refetch: refetchChapter,
  } = useChapterProgressQuery();
  const {
    data: historyData,
    isLoading: historyLoading,
    refetch: refetchHistory,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useRewardsHistoryInfiniteQuery();

  const [refreshing, setRefreshing] = useState(false);
  const [showAllHistory, setShowAllHistory] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    try {
      await Promise.all([refetchToday(), refetchChapter(), refetchHistory(), refetchProfile()]);
    } catch {
      // Ignore network errors on pull refresh
    } finally {
      setRefreshing(false);
    }
  }, [refetchToday, refetchChapter, refetchHistory, refetchProfile]);

  const realtimeUserId = useAuthStore((s) => s.user?.id);

  // Realtime Live Subscription (debounced to coalesce multi-table XP transaction events)
  useEffect(() => {
    if (!realtimeUserId) return;

    let refreshTimer: ReturnType<typeof setTimeout> | null = null;
    let pendingHistory = false;

    const scheduleSync = (includeHistory: boolean) => {
      if (includeHistory) pendingHistory = true;
      if (refreshTimer) clearTimeout(refreshTimer);
      refreshTimer = setTimeout(() => {
        refreshTimer = null;
        if (pendingHistory) {
          pendingHistory = false;
          refetchHistory();
          refetchToday();
        }
        refetchProfile();
      }, 350);
    };

    const channelName = `progress-screen-${realtimeUserId}-${Math.random().toString(36).substring(2, 9)}`;
    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'rewards_history',
          filter: `user_id=eq.${realtimeUserId}`,
        },
        () => scheduleSync(true),
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'user_progression',
          filter: `id=eq.${realtimeUserId}`,
        },
        () => scheduleSync(false),
      )
      .subscribe();

    return () => {
      if (refreshTimer) clearTimeout(refreshTimer);
      try {
        supabase.removeChannel(channel);
      } catch {
        // silent cleanup failure
      }
    };
  }, [realtimeUserId, refetchHistory, refetchToday, refetchProfile]);

  // Progression Mathematics
  const currentLevelMinXp = currentLevel > 1 ? getXpRequiredForNextLevel(currentLevel - 1) : 0;
  const nextLevelXp = getXpRequiredForNextLevel(currentLevel);
  const xpIntoLevel = Math.max(0, totalXp - currentLevelMinXp);
  const xpRequiredForLevel = Math.max(1, nextLevelXp - currentLevelMinXp);
  const xpRemaining = Math.max(0, nextLevelXp - totalXp);
  const xpPercent = Math.min(100, Math.max(0, (xpIntoLevel / xpRequiredForLevel) * 100));

  // Streak & Activity
  const currentStreak =
    profileData?.stats?.currentStreak ??
    streakState?.current_streak ??
    streakState?.currentDailyStreak ??
    streakState?.activeStreak ??
    0;

  // XP History Items
  const allHistoryItems = historyData?.pages.flatMap((page) => page) || [];
  const displayedHistory = showAllHistory ? allHistoryItems : allHistoryItems.slice(0, 5);

  const handleToggleHistory = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setShowAllHistory((prev) => !prev);
  };

  const handleExploreJourney = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push('/(app)/(tabs)/tasks');
  };

  const handleOpenSettings = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push('/(app)/profile/notifications');
  };

  return (
    <View
      style={[
        styles.container,
        { paddingTop: insets.top },
        isLight && { backgroundColor: '#F6F7FB' },
      ]}
    >
      {/* ── Top Header ────────────────────────────────────────────── */}
      <View style={styles.navBar}>
        <Pressable
          accessibilityLabel={t('common.back', 'Back')}
          accessibilityRole="button"
          hitSlop={12}
          style={[styles.navBtn, isLight && { backgroundColor: '#FFFFFF', borderColor: '#E2E6EF' }]}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            router.back();
          }}
        >
          <ChevronLeft color={isLight ? '#172033' : '#FFFFFF'} size={24} />
        </Pressable>

        <Text style={[styles.navTitle, isLight && { color: '#172033' }]}>
          {t('progress.title', 'Your Progress')}
        </Text>

        <Pressable
          accessibilityLabel={t('progress.manageReminders', 'Manage Alerts & Reminders')}
          accessibilityRole="button"
          hitSlop={12}
          style={styles.navBtn}
          onPress={handleOpenSettings}
        >
          <Settings color={isLight ? '#536174' : '#CBD5E1'} size={20} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 24) + 20 },
        ]}
        refreshControl={
          <RefreshControl
            colors={['#A855F7']}
            refreshing={refreshing}
            tintColor="#A855F7"
            onRefresh={onRefresh}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* ── Hero Section ──────────────────────────────────────────── */}
        <View style={styles.heroSection}>
          <View style={styles.heroTextCol}>
            <Text style={[styles.heroSmallSteps, isLight && { color: '#536174' }]}>
              {t('progress.smallSteps', 'Small Steps')}
            </Text>
            <View style={styles.heroTitleRow}>
              <Text style={[styles.heroBig, isLight && { color: '#172033' }]}>
                {t('progress.big', 'Big ')}
              </Text>
              <Text style={[styles.heroResults, isLight && { color: '#7138D4' }]}>
                {t('progress.results', 'Results')}
              </Text>
            </View>
            <Text style={[styles.heroSubtitle, isLight && { color: '#78869A' }]}>
              {t('progress.heroSubtitle', "Keep going, you're doing great!")}
            </Text>
          </View>
          <View style={styles.heroTrophyWrapper}>
            <ProgressTrophyIllustration height={130} width={140} />
          </View>
        </View>

        {/* ── CURRENT PROGRESSION Card ─────────────────────────────── */}
        <View
          style={[
            styles.progressionCard,
            isLight && {
              backgroundColor: '#FFFFFF',
              borderColor: '#E2E6EF',
              shadowColor: 'rgba(0,0,0,0.06)',
            },
          ]}
        >
          {/* Header Row */}
          <View style={styles.cardHeaderRow}>
            <View style={styles.cardHeaderBadgeTitle}>
              <View
                style={[
                  styles.crownBadge,
                  isLight && { backgroundColor: '#EDE9FE', borderColor: '#E2E6EF' },
                ]}
              >
                <Crown color={isLight ? '#7138D4' : '#C084FC'} size={16} />
              </View>
              <Text style={[styles.cardCategoryLabel, isLight && { color: '#7138D4' }]}>
                {t('progress.currentProgression', 'CURRENT PROGRESSION')}
              </Text>
            </View>
          </View>

          {/* Level & XP Row */}
          <View style={styles.levelRow}>
            <View style={styles.levelCol}>
              <View style={styles.levelValueRow}>
                <Text style={[styles.levelPrefix, isLight && { color: '#7138D4' }]}>
                  {t('progress.level', 'LV')}{' '}
                </Text>
                <Text style={[styles.levelNumber, isLight && { color: '#172033' }]}>
                  {currentLevel}
                </Text>
              </View>
              <Text style={[styles.levelHelperText, isLight && { color: '#536174' }]}>
                {t('progress.levelSubtitle', 'Keep completing tasks to level up!')}
              </Text>
            </View>

            <Text style={[styles.xpRatioText, isLight && { color: '#172033' }]}>
              {xpIntoLevel} / {xpRequiredForLevel} XP
            </Text>
          </View>

          {/* Progress Bar Track */}
          <View style={[styles.progressTrack, isLight && { backgroundColor: '#E2E6EF' }]}>
            <View style={[styles.progressFill, { width: `${Math.max(xpPercent, 3)}%` }]} />
          </View>

          {/* Metric Sub-Cards */}
          <View style={styles.subCardsRow}>
            {/* Sub-Card 1: XP to next level */}
            <View
              style={[
                styles.subCard,
                isLight && { backgroundColor: '#F6F7FB', borderColor: '#E2E6EF' },
              ]}
            >
              <View style={styles.subCardIconAmber}>
                <Zap color="#FBBF24" size={18} />
              </View>
              <View style={styles.subCardTextCol}>
                <Text
                  numberOfLines={1}
                  style={[styles.subCardValue, isLight && { color: '#172033' }]}
                >
                  {xpRemaining} XP
                </Text>
                <Text
                  numberOfLines={1}
                  style={[styles.subCardSubtitle, isLight && { color: '#536174' }]}
                >
                  {t('progress.toNextLevel', 'to next level')}
                </Text>
              </View>
            </View>

            {/* Sub-Card 2: Completed percentage */}
            <View
              style={[
                styles.subCard,
                isLight && { backgroundColor: '#F6F7FB', borderColor: '#E2E6EF' },
              ]}
            >
              <View style={styles.subCardIconPurple}>
                <TrendingUp color="#A855F7" size={18} />
              </View>
              <View style={styles.subCardTextCol}>
                <Text
                  numberOfLines={1}
                  style={[styles.subCardValue, isLight && { color: '#172033' }]}
                >
                  {Math.round(xpPercent)}%
                </Text>
                <Text
                  numberOfLines={1}
                  style={[styles.subCardSubtitle, isLight && { color: '#536174' }]}
                >
                  {t('progress.completed', 'Completed')}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* ── JOURNEY Card ─────────────────────────────────────────── */}
        <View
          style={[
            styles.journeyCard,
            isLight && {
              backgroundColor: '#FFFFFF',
              borderColor: '#E2E6EF',
              shadowColor: 'rgba(0,0,0,0.06)',
            },
          ]}
        >
          <JourneyMountainIllustration height={85} width={150} />

          <View style={styles.journeyContentRow}>
            <View
              style={[
                styles.journeyBadge,
                isLight && { backgroundColor: '#EDE9FE', borderColor: '#E2E6EF' },
              ]}
            >
              <Map color={isLight ? '#7138D4' : '#C084FC'} size={20} />
            </View>

            <View style={styles.journeyTextCol}>
              <Text style={[styles.journeyCategoryLabel, isLight && { color: '#7138D4' }]}>
                {t('progress.journey', 'JOURNEY')}
              </Text>
              {chapterLoading ? (
                <ActivityIndicator
                  color="#A855F7"
                  size="small"
                  style={{ alignSelf: 'flex-start', marginVertical: 4 }}
                />
              ) : chapterData ? (
                <>
                  <Text
                    numberOfLines={1}
                    style={[styles.journeyTitle, isLight && { color: '#172033' }]}
                  >
                    {chapterData.goal}
                  </Text>
                  <Text
                    numberOfLines={1}
                    style={[styles.journeySubtitle, isLight && { color: '#536174' }]}
                  >
                    Day {chapterData.current_day} / {chapterData.duration_days}
                  </Text>
                </>
              ) : (
                <>
                  <Text style={[styles.journeyTitle, isLight && { color: '#172033' }]}>
                    {t('progress.noActiveJourney', 'No active journey')}
                  </Text>
                  <Text style={[styles.journeySubtitle, isLight && { color: '#536174' }]}>
                    {t(
                      'progress.noActiveJourneySub',
                      'Start a journey to track your progress and unlock rewards.',
                    )}
                  </Text>
                </>
              )}
            </View>

            <Pressable
              accessibilityRole="button"
              style={styles.exploreBtn}
              onPress={handleExploreJourney}
            >
              <Text style={styles.exploreBtnText}>{t('progress.explore', 'Explore')}</Text>
              <ChevronRight color="#FFFFFF" size={14} />
            </Pressable>
          </View>
        </View>

        {/* ── TODAY'S PROGRESS Card ────────────────────────────────── */}
        <View
          style={[
            styles.todayCard,
            isLight && {
              backgroundColor: '#FFFFFF',
              borderColor: '#E2E6EF',
              shadowColor: 'rgba(0,0,0,0.06)',
            },
          ]}
        >
          <View style={styles.todayHeaderRow}>
            <View style={styles.todayHeaderBadgeTitle}>
              <View
                style={[
                  styles.targetBadge,
                  isLight && { backgroundColor: '#EDE9FE', borderColor: '#E2E6EF' },
                ]}
              >
                <Target color={isLight ? '#7138D4' : '#C084FC'} size={16} />
              </View>
              <Text style={[styles.todayCategoryLabel, isLight && { color: '#7138D4' }]}>
                {t('progress.todaysProgress', "TODAY'S PROGRESS")}
              </Text>
            </View>
            <Text style={[styles.todayDateText, isLight && { color: '#78869A' }]}>
              {formatHeaderDate()}
            </Text>
          </View>

          {todayLoading ? (
            <View style={styles.todayLoadingContainer}>
              <ActivityIndicator color="#A855F7" size="small" />
            </View>
          ) : (
            <View style={styles.todayStatsRow}>
              {/* Stat 1: XP Earned */}
              <View
                style={[
                  styles.todayStatCol,
                  isLight && { backgroundColor: '#F6F7FB', borderColor: '#E2E6EF' },
                ]}
              >
                <Zap color="#FBBF24" size={24} />
                <Text style={[styles.todayStatNumber, isLight && { color: '#172033' }]}>
                  {todayData?.xp ?? 0}
                </Text>
                <Text
                  numberOfLines={1}
                  style={[styles.todayStatLabel, isLight && { color: '#536174' }]}
                >
                  {t('progress.xpEarned', 'XP Earned')}
                </Text>
              </View>

              {/* Stat 2: Tasks Completed */}
              <View
                style={[
                  styles.todayStatCol,
                  isLight && { backgroundColor: '#F6F7FB', borderColor: '#E2E6EF' },
                ]}
              >
                <Target color="#38BDF8" size={24} />
                <Text style={[styles.todayStatNumber, isLight && { color: '#172033' }]}>
                  {todayData?.count ?? 0}
                </Text>
                <Text
                  numberOfLines={1}
                  style={[styles.todayStatLabel, isLight && { color: '#536174' }]}
                >
                  {t('progress.tasksCompleted', 'Tasks Completed')}
                </Text>
              </View>

              {/* Stat 3: Day Streak */}
              <View
                style={[
                  styles.todayStatCol,
                  isLight && { backgroundColor: '#F6F7FB', borderColor: '#E2E6EF' },
                ]}
              >
                <Flame color="#FB923C" size={24} />
                <Text style={[styles.todayStatNumber, isLight && { color: '#172033' }]}>
                  {currentStreak}
                </Text>
                <Text
                  numberOfLines={1}
                  style={[styles.todayStatLabel, isLight && { color: '#536174' }]}
                >
                  {t('progress.dayStreak', 'Day Streak')}
                </Text>
              </View>
            </View>
          )}
        </View>

        {/* ── XP HISTORY Section ───────────────────────────────────── */}
        <View style={styles.historySection}>
          <View style={styles.historyHeaderRow}>
            <Text style={[styles.historySectionTitle, isLight && { color: '#78869A' }]}>
              {t('progress.xpHistory', 'XP HISTORY')}
            </Text>

            {allHistoryItems.length > 5 && (
              <Pressable
                accessibilityRole="button"
                hitSlop={8}
                style={styles.viewAllBtn}
                onPress={handleToggleHistory}
              >
                <Text style={[styles.viewAllText, isLight && { color: '#7138D4' }]}>
                  {showAllHistory
                    ? t('progress.showLess', 'Show Less')
                    : t('progress.viewAll', 'View All')}
                </Text>
                <ChevronRight color={isLight ? '#7138D4' : '#94A3B8'} size={14} />
              </Pressable>
            )}
          </View>

          {historyLoading ? (
            <View style={styles.historyLoadingBox}>
              <ActivityIndicator color="#A855F7" size="large" />
            </View>
          ) : allHistoryItems.length === 0 ? (
            <View
              style={[
                styles.emptyContainer,
                isLight && { backgroundColor: '#FFFFFF', borderColor: '#E2E6EF' },
              ]}
            >
              <View style={styles.emptyTrophyCircle}>
                <Trophy color="#6B21A8" size={32} />
              </View>
              <Text style={[styles.emptyTitle, isLight && { color: '#172033' }]}>
                {t('progress.noHistory', 'No XP earned yet')}
              </Text>
              <Text style={[styles.emptySubtitle, isLight && { color: '#536174' }]}>
                {t(
                  'progress.noHistorySub',
                  'Complete tasks and missions to build your progression history.',
                )}
              </Text>
            </View>
          ) : (
            <View
              style={[
                styles.historyListCard,
                isLight && {
                  backgroundColor: '#FFFFFF',
                  borderColor: '#E2E6EF',
                  shadowColor: 'rgba(0,0,0,0.06)',
                },
              ]}
            >
              {displayedHistory.map((item, index) => {
                const { icon, bg } = getSourceIcon(item.source);
                const isLast = index === displayedHistory.length - 1;

                return (
                  <View
                    key={item.id || `${item.created_at}-${index}`}
                    style={[styles.historyRow, !isLast && styles.historyRowBorder]}
                  >
                    <View style={[styles.historyIconBox, { backgroundColor: bg }]}>{icon}</View>

                    <View style={styles.historyInfoCol}>
                      <Text
                        numberOfLines={1}
                        style={[styles.historyItemTitle, isLight && { color: '#172033' }]}
                      >
                        {item.description || mapSourceToUI(item.source, t)}
                      </Text>
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 6,
                          marginTop: 2,
                          flexWrap: 'wrap',
                        }}
                      >
                        {item.metadata?.challenge_day ? (
                          <Text style={styles.historyTierBadge}>
                            Day {item.metadata.challenge_day}
                            {item.metadata.tier
                              ? ` • ${String(item.metadata.tier).toUpperCase()}`
                              : ''}
                          </Text>
                        ) : item.source === 'personal_task' ? (
                          <Text style={styles.historyCustomBadge}>Custom Task</Text>
                        ) : null}
                        <Text style={[styles.historyItemDate, isLight && { color: '#78869A' }]}>
                          {formatHistoryDate(item.created_at)}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.historyXpCol}>
                      <Text style={[styles.historyXpValue, isLight && { color: '#16A34A' }]}>
                        +{item.xp} XP
                      </Text>
                      {item.coins > 0 && (
                        <Text style={[styles.historyCoinsValue, isLight && { color: '#D97706' }]}>
                          +{item.coins} Coins
                        </Text>
                      )}
                    </View>

                    <ChevronRight
                      color={isLight ? '#9AA4B2' : '#475569'}
                      size={16}
                      style={styles.historyChevron}
                    />
                  </View>
                );
              })}

              {showAllHistory && hasNextPage && (
                <Pressable
                  disabled={isFetchingNextPage}
                  style={[styles.loadMoreBtn, isLight && { borderTopColor: '#E2E6EF' }]}
                  onPress={() => fetchNextPage()}
                >
                  {isFetchingNextPage ? (
                    <ActivityIndicator color="#A855F7" size="small" />
                  ) : (
                    <Text style={[styles.loadMoreText, isLight && { color: '#7138D4' }]}>
                      Load More
                    </Text>
                  )}
                </Pressable>
              )}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#03030A',
  },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  navBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  navTitle: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 20,
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
    gap: 16,
  },

  /* Hero Section */
  heroSection: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  heroTextCol: {
    flex: 1,
    paddingRight: 8,
  },
  heroSmallSteps: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 16,
    color: '#94A3B8',
    marginBottom: 2,
  },
  heroTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  heroBig: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 32,
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  heroResults: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 32,
    color: '#A855F7',
    letterSpacing: 0.5,
  },
  heroSubtitle: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 13,
    color: '#64748B',
    marginTop: 4,
  },
  heroTrophyWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* Current Progression Card */
  progressionCard: {
    backgroundColor: 'rgba(18, 14, 34, 0.85)',
    borderColor: 'rgba(168, 85, 247, 0.28)',
    borderWidth: 1.2,
    borderRadius: 20,
    padding: 18,
    shadowColor: '#A855F7',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  cardHeaderBadgeTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  crownBadge: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: 'rgba(168, 85, 247, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(168, 85, 247, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardCategoryLabel: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 12,
    color: '#C084FC',
    letterSpacing: 1,
  },
  levelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 14,
  },
  levelCol: {
    flex: 1,
    paddingRight: 10,
  },
  levelValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  levelPrefix: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 28,
    color: '#FFFFFF',
  },
  levelNumber: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 28,
    color: '#A855F7',
  },
  levelHelperText: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 13,
    color: '#94A3B8',
    marginTop: 2,
  },
  xpRatioText: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 13,
    color: '#E2E8F0',
    marginTop: 6,
  },
  progressTrack: {
    height: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 16,
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#A855F7',
    borderRadius: 4,
  },
  subCardsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  subCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 10,
  },
  subCardIconAmber: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: 'rgba(251, 191, 36, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  subCardIconPurple: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: 'rgba(168, 85, 247, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  subCardTextCol: {
    flex: 1,
  },
  subCardValue: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 16,
    color: '#FFFFFF',
  },
  subCardSubtitle: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 1,
  },

  /* JOURNEY Card */
  journeyCard: {
    backgroundColor: 'rgba(18, 14, 34, 0.85)',
    borderColor: 'rgba(168, 85, 247, 0.28)',
    borderWidth: 1.2,
    borderRadius: 20,
    padding: 16,
    overflow: 'hidden',
    position: 'relative',
  },
  journeyContentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    zIndex: 2,
  },
  journeyBadge: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: 'rgba(168, 85, 247, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(168, 85, 247, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  journeyTextCol: {
    flex: 1,
  },
  journeyCategoryLabel: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 11,
    color: '#C084FC',
    letterSpacing: 1,
    marginBottom: 2,
  },
  journeyTitle: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 15,
    color: '#FFFFFF',
  },
  journeySubtitle: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 2,
    maxWidth: 200,
  },
  exploreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#9333EA',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 20,
    shadowColor: '#9333EA',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
  },
  exploreBtnText: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 12,
    color: '#FFFFFF',
  },

  /* TODAY'S PROGRESS Card */
  todayCard: {
    backgroundColor: 'rgba(18, 14, 34, 0.85)',
    borderColor: 'rgba(168, 85, 247, 0.28)',
    borderWidth: 1.2,
    borderRadius: 20,
    padding: 16,
  },
  todayHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  todayHeaderBadgeTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  targetBadge: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: 'rgba(168, 85, 247, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(168, 85, 247, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  todayCategoryLabel: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 12,
    color: '#C084FC',
    letterSpacing: 1,
  },
  todayDateText: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 12,
    color: '#94A3B8',
  },
  todayLoadingContainer: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  todayStatsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  todayStatCol: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  todayStatNumber: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 22,
    color: '#FFFFFF',
    marginTop: 8,
  },
  todayStatLabel: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 4,
    textAlign: 'center',
  },

  /* XP HISTORY Section */
  historySection: {
    gap: 12,
    marginTop: 4,
  },
  historyHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  historySectionTitle: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 15,
    color: '#FFFFFF',
    letterSpacing: 0.8,
  },
  viewAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  viewAllText: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 12,
    color: '#94A3B8',
  },
  historyLoadingBox: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  emptyContainer: {
    backgroundColor: 'rgba(18, 14, 34, 0.6)',
    borderColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1,
    borderRadius: 18,
    padding: 36,
    alignItems: 'center',
    gap: 8,
  },
  emptyTrophyCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(168, 85, 247, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 15,
    color: '#FFFFFF',
  },
  emptySubtitle: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    maxWidth: 240,
  },
  historyListCard: {
    backgroundColor: 'rgba(18, 14, 34, 0.85)',
    borderColor: 'rgba(168, 85, 247, 0.2)',
    borderWidth: 1,
    borderRadius: 18,
    overflow: 'hidden',
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  historyRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.05)',
  },
  historyIconBox: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  historyInfoCol: {
    flex: 1,
  },
  historyItemTitle: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 14,
    color: '#FFFFFF',
    marginBottom: 2,
  },
  historyItemDate: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 11,
    color: '#64748B',
  },
  historyTierBadge: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 10,
    color: '#C084FC',
    backgroundColor: 'rgba(192, 132, 252, 0.15)',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  historyCustomBadge: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 10,
    color: '#FBBF24',
    backgroundColor: 'rgba(251, 191, 36, 0.15)',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  historyXpCol: {
    alignItems: 'flex-end',
    marginRight: 6,
  },
  historyXpValue: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 15,
    color: '#4ADE80',
  },
  historyCoinsValue: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 11,
    color: '#FBBF24',
    marginTop: 1,
  },
  historyChevron: {
    marginLeft: 2,
  },
  loadMoreBtn: {
    paddingVertical: 14,
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.06)',
  },
  loadMoreText: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 13,
    color: '#A855F7',
  },
});
