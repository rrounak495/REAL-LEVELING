import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  Pressable,
  Alert,
  AppState,
  type AppStateStatus,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';
import Animated, { FadeInDown, useAnimatedStyle, withSpring } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useQueryClient } from '@tanstack/react-query';
import { StatCard } from '@/components/ui/StatCard';
import {
  TaskTabs,
  TaskSectionHeader,
  TaskCard,
  TaskBottomSheet,
  type TaskTabKey,
  type TaskCardData,
} from '@/components/tasks';
import { MissionCompletionModal } from '@/components/home/mission/MissionCompletionModal';

import { useDashboardStore } from '@/store/dashboard.store';
import { useAuthStore } from '@/store/auth.store';

import {
  useActiveTasks,
  useUpcomingTasks,
  useCompletedTasks,
  useCompleteTask,
} from '@/features/quests/hooks/useMissionQueries';
import { formatTaskTimeDisplay } from '@/features/quests/utils/resolveTaskReminderDate';
import { getLocalDayKey, getMsUntilNextMidnight } from '@/utils/dateKey';
import { type CustomTask } from '@/types/task.types';

import { useLiveProgress } from '@/features/progress/hooks/useLiveProgress';
import { useBottomTabBarPadding } from '@/components/navigation/FloatingTabBar';
import { colors, fontFamily, spacing, radius, useAppTheme } from '@/theme';

const EMPTY_TASKS: CustomTask[] = [];

// Helper to convert CustomTask to TaskCardData format for the UI
function mapTaskToCardData(task: CustomTask, isCompleting = false): TaskCardData {
  const completedAtTime = task.completedAt
    ? new Date(task.completedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : undefined;

  const timeDisplay = formatTaskTimeDisplay(task.customTime, task.timeSlot);
  const notes =
    typeof task.notes === 'string' && task.notes.trim().length > 0 ? task.notes.trim() : undefined;

  return {
    id: task.id,
    title: task.title,
    xp: task.xp || 10,
    repeat: task.repeat || 'once',
    scheduledDate: task.scheduledDate,
    reminderMode: task.reminderMode || 'notification',
    isCompleted: task.completed,
    isCompleting,
    ...(timeDisplay ? { time: timeDisplay } : {}),
    ...(notes ? { notes } : {}),
    ...(completedAtTime ? { completedAt: completedAtTime } : {}),
  };
}

export default function TasksScreen() {
  const insets = useSafeAreaInsets();
  const bottomPadding = useBottomTabBarPadding();
  const { user } = useAuthStore();
  const initialize = useDashboardStore((s) => s.initialize);
  const { colors: themeColors, isLight } = useAppTheme();

  useEffect(() => {
    if (user?.id) {
      initialize();
    }
  }, [user?.id, initialize]);

  const queryClient = useQueryClient();
  const [dayKey, setDayKey] = useState(() => getLocalDayKey());
  const lastDayKeyRef = useRef(getLocalDayKey());
  const midnightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── AppState & Local Midnight Rollover ──
  useEffect(() => {
    // 1. AppState listener: Check if local calendar day changed upon coming to foreground
    const handleAppStateChange = (nextAppState: AppStateStatus) => {
      if (nextAppState === 'active') {
        const todayKey = getLocalDayKey();
        if (todayKey !== lastDayKeyRef.current) {
          lastDayKeyRef.current = todayKey;
          setDayKey(todayKey);
          queryClient.invalidateQueries({ queryKey: ['missions'] });
          queryClient.invalidateQueries({ queryKey: ['progress'] });
        }
      }
    };

    const appStateSub = AppState.addEventListener('change', handleAppStateChange);

    // 2. Midnight Rollover Timer: invalidate automatically at 00:00:01 local midnight
    const scheduleMidnightTimer = () => {
      if (midnightTimerRef.current) {
        clearTimeout(midnightTimerRef.current);
      }
      const msUntilMidnight = getMsUntilNextMidnight();
      midnightTimerRef.current = setTimeout(() => {
        const nextKey = getLocalDayKey();
        lastDayKeyRef.current = nextKey;
        setDayKey(nextKey);
        queryClient.invalidateQueries({ queryKey: ['missions'] });
        queryClient.invalidateQueries({ queryKey: ['progress'] });
        scheduleMidnightTimer();
      }, msUntilMidnight);
    };

    scheduleMidnightTimer();

    return () => {
      appStateSub.remove();
      if (midnightTimerRef.current) {
        clearTimeout(midnightTimerRef.current);
      }
    };
  }, [queryClient]);

  const liveProgress = useLiveProgress();

  const [activeTab, setActiveTab] = useState<TaskTabKey>('mytasks');

  const { data: pendingTasks = EMPTY_TASKS } = useActiveTasks(dayKey);
  const { data: upcomingTasks = EMPTY_TASKS } = useUpcomingTasks(dayKey);
  const { data: completedTasks = EMPTY_TASKS } = useCompletedTasks(dayKey);
  const completeTaskMutation = useCompleteTask();

  const [sheetVisible, setSheetVisible] = useState(false);
  const [editTask, setEditTask] = useState<CustomTask | null>(null);

  const [confirmTaskId, setConfirmTaskId] = useState<string | null>(null);
  const [submittingTaskId, setSubmittingTaskId] = useState<string | null>(null);

  const handleAddPress = useCallback(() => {
    if (sheetVisible) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setEditTask(null);
    setSheetVisible(true);
  }, [sheetVisible]);

  const handleTaskToggle = useCallback(
    (id: string) => {
      // 1. Guard against any submission currently in flight
      if (completeTaskMutation.isPending || submittingTaskId) return;

      // 2. Ensure task is pending (not already completed)
      const isPending = pendingTasks.some((task: CustomTask) => task.id === id);
      if (!isPending) return;

      // 3. Open confirmation modal
      setConfirmTaskId(id);
    },
    [completeTaskMutation.isPending, submittingTaskId, pendingTasks],
  );

  const handleCancelConfirmation = useCallback(() => {
    setConfirmTaskId(null);
  }, []);

  const handleConfirmCompletion = useCallback(() => {
    if (!confirmTaskId || submittingTaskId || completeTaskMutation.isPending) return;

    // Verify task is still in pendingTasks before attempting mutation
    const isStillPending = pendingTasks.some((task: CustomTask) => task.id === confirmTaskId);
    if (!isStillPending) {
      setConfirmTaskId(null);
      return;
    }

    const taskIdToComplete = confirmTaskId;
    setSubmittingTaskId(taskIdToComplete);
    setConfirmTaskId(null);

    completeTaskMutation.mutate(
      { taskId: taskIdToComplete },
      {
        onError: (err: any) => {
          Alert.alert(
            'Task Completion Failed',
            err?.message || 'Could not complete the task. Please try again.',
          );
        },
        onSettled: () => {
          setSubmittingTaskId(null);
        },
      },
    );
  }, [confirmTaskId, submittingTaskId, completeTaskMutation, pendingTasks]);

  const handleTaskEdit = useCallback(
    (id: string) => {
      if (sheetVisible) return;
      // Guard against opening editor while task is actively completing
      if (submittingTaskId === id) return;

      const t =
        pendingTasks.find((task: CustomTask) => task.id === id) ||
        upcomingTasks.find((task: CustomTask) => task.id === id) ||
        completedTasks.find((task: CustomTask) => task.id === id);
      if (t) {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        setEditTask(t);
        setSheetVisible(true);
      }
    },
    [sheetVisible, pendingTasks, upcomingTasks, completedTasks, submittingTaskId],
  );

  const handleSheetClose = useCallback(() => {
    setSheetVisible(false);
    setEditTask(null);
  }, []);

  // ── Memoized Task Card Data to prevent unnecessary list re-renders ──
  const mappedPendingTasks = useMemo(() => {
    return pendingTasks.map((item: CustomTask) => ({
      id: item.id,
      cardData: mapTaskToCardData(item, submittingTaskId === item.id),
    }));
  }, [pendingTasks, submittingTaskId]);

  const mappedUpcomingTasks = useMemo(() => {
    return upcomingTasks.map((item: CustomTask) => ({
      id: item.id,
      cardData: mapTaskToCardData(item),
    }));
  }, [upcomingTasks]);

  const mappedCompletedTasks = useMemo(() => {
    return completedTasks.map((item: CustomTask) => ({
      id: item.id,
      cardData: mapTaskToCardData(item),
    }));
  }, [completedTasks]);

  // ── Progress Bar Animation ──
  const progressAnimStyle = useAnimatedStyle(() => {
    return {
      width: withSpring(`${liveProgress.completionPercentage}%`, {
        damping: 20,
        stiffness: 90,
      }),
    };
  });

  return (
    <>
      <StatusBar style={isLight ? 'dark' : 'light'} />
      <View
        style={[styles.screen, { paddingTop: insets.top, backgroundColor: themeColors.bg.void }]}
      >
        <ScrollView
          contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomPadding + 96 }]}
          showsVerticalScrollIndicator={false}
        >
          {/* ═══ EXISTING HEADER — PRESERVED EXACTLY ═══ */}
          <Animated.View entering={FadeInDown.duration(500)} style={styles.header}>
            <View style={styles.headerRow}>
              <View style={styles.headerTextContainer}>
                <Text style={[styles.headerTitle, { color: themeColors.text.primary }]}>
                  QUEST BOARD
                </Text>
                <Text style={[styles.headerSubtitle, { color: themeColors.text.secondary }]}>
                  {liveProgress.headerCaption}
                </Text>
              </View>
            </View>
          </Animated.View>

          {/* ═══ HEADER PROGRESS BAR (Sprint 5) ═══ */}
          <Animated.View
            entering={FadeInDown.delay(50).duration(500)}
            style={styles.progressBarContainer}
          >
            <View style={[styles.progressBarTrack, isLight && { backgroundColor: '#E2E6EF' }]}>
              <Animated.View style={[styles.progressBarFill, progressAnimStyle]} />
            </View>
          </Animated.View>

          {/* ═══ EXISTING SUMMARY CARDS — PRESERVED EXACTLY ═══ */}
          <Animated.View entering={FadeInDown.delay(100).duration(500)} style={styles.summaryRow}>
            <StatCard
              compact
              icon="📋"
              label="DAILY"
              style={styles.summaryCard}
              value={`${liveProgress.completedToday}/${liveProgress.totalToday}`}
            />
            <StatCard
              compact
              icon="📅"
              label="WEEKLY"
              style={styles.summaryCard}
              value={`${liveProgress.completedWeekly}/${liveProgress.totalWeekly}`}
            />
            <StatCard
              compact
              icon="🔥"
              label="STREAK"
              style={styles.summaryCard}
              value={liveProgress.currentStreak}
            />
          </Animated.View>

          {/* ═══ NEW: SEGMENTED TABS ═══ */}
          <Animated.View
            entering={FadeInDown.delay(200).duration(500)}
            style={styles.tabsContainer}
          >
            <TaskTabs activeTab={activeTab} onTabChange={setActiveTab} />
          </Animated.View>

          {/* ═══ TAB CONTENT ═══ */}
          <Animated.View
            key={activeTab}
            entering={FadeInDown.duration(300).delay(100)}
            style={styles.contentContainer}
          >
            {activeTab === 'mytasks' && (
              <View style={styles.listContainer}>
                <TaskSectionHeader title="MY TASKS" />
                {pendingTasks.length === 0 ? (
                  <Pressable
                    accessibilityHint="Tap to create a new task"
                    accessibilityLabel="No active quests. Tap to assign yourself a new objective."
                    accessibilityRole="button"
                    style={({ pressed }) => [
                      styles.premiumEmptyState,
                      isLight && { backgroundColor: '#FFFFFF', borderColor: '#CBD5E1' },
                      pressed && { opacity: 0.85, transform: [{ scale: 0.99 }] },
                    ]}
                    onPress={handleAddPress}
                  >
                    <Text style={{ fontSize: 38, marginBottom: 16 }}>📜</Text>
                    <Text style={[styles.emptyTitle, isLight && { color: '#172033' }]}>
                      NO ACTIVE QUESTS
                    </Text>
                    <Text style={[styles.emptyDescription, isLight && { color: '#536174' }]}>
                      Your quest log is empty. Tap here or the + button to assign yourself a new
                      objective.
                    </Text>
                  </Pressable>
                ) : (
                  mappedPendingTasks.map(
                    ({ id, cardData }: { id: string; cardData: TaskCardData }) => (
                      <TaskCard
                        key={id}
                        task={cardData}
                        onPress={handleTaskEdit}
                        onToggle={handleTaskToggle}
                      />
                    ),
                  )
                )}

                {mappedUpcomingTasks.length > 0 && (
                  <View style={styles.upcomingSection}>
                    <TaskSectionHeader title="UPCOMING" />
                    {mappedUpcomingTasks.map(
                      ({ id, cardData }: { id: string; cardData: TaskCardData }) => (
                        <TaskCard key={id} task={cardData} onPress={handleTaskEdit} />
                      ),
                    )}
                  </View>
                )}
              </View>
            )}

            {activeTab === 'completed' && (
              <View>
                {/* ═══ COMPLETED DASHBOARD SUMMARY ═══ */}
                <View
                  style={[
                    styles.dashboardSummary,
                    isLight && {
                      backgroundColor: '#FFFFFF',
                      borderColor: '#E2E6EF',
                      shadowColor: 'rgba(0,0,0,0.06)',
                    },
                  ]}
                >
                  <Text style={[styles.dashboardTitle, isLight && { color: '#78869A' }]}>
                    TODAY'S PROGRESS
                  </Text>
                  <View style={styles.dashboardGrid}>
                    <View style={styles.dashboardMetric}>
                      <Text style={[styles.dashboardMetricValue, isLight && { color: '#172033' }]}>
                        {completedTasks.length}
                      </Text>
                      <Text style={[styles.dashboardMetricLabel, isLight && { color: '#536174' }]}>
                        Tasks
                      </Text>
                    </View>
                    <View style={styles.dashboardMetric}>
                      <Text style={[styles.dashboardMetricValue, isLight && { color: '#172033' }]}>
                        {liveProgress.completedToday}
                      </Text>
                      <Text style={[styles.dashboardMetricLabel, isLight && { color: '#536174' }]}>
                        Missions
                      </Text>
                    </View>
                    <View style={styles.dashboardMetric}>
                      <Text style={[styles.dashboardMetricValue, { color: colors.purple[300] }]}>
                        +{liveProgress.xpEarnedToday}
                      </Text>
                      <Text style={[styles.dashboardMetricLabel, isLight && { color: '#536174' }]}>
                        XP Earned
                      </Text>
                    </View>
                    <View style={styles.dashboardMetric}>
                      <Text
                        style={[styles.dashboardMetricValue, { color: colors.semantic.success }]}
                      >
                        {Math.round(liveProgress.completionPercentage)}%
                      </Text>
                      <Text style={[styles.dashboardMetricLabel, isLight && { color: '#536174' }]}>
                        Completion
                      </Text>
                    </View>
                  </View>
                </View>

                <TaskSectionHeader title="COMPLETED ITEMS" />
                {completedTasks.length === 0 ? (
                  <View
                    style={[
                      styles.premiumEmptyState,
                      isLight && { backgroundColor: '#FFFFFF', borderColor: '#CBD5E1' },
                    ]}
                  >
                    <Text style={{ fontSize: 38, marginBottom: 16 }}>⚔️</Text>
                    <Text style={[styles.emptyTitle, isLight && { color: '#172033' }]}>
                      THE DAY IS STILL YOUNG
                    </Text>
                    <Text style={[styles.emptyDescription, isLight && { color: '#536174' }]}>
                      Every great leveler starts with a single completed mission. Begin your
                      training.
                    </Text>
                  </View>
                ) : (
                  mappedCompletedTasks.map(
                    ({ id, cardData }: { id: string; cardData: TaskCardData }) => (
                      <TaskCard key={id} task={cardData} onPress={handleTaskEdit} />
                    ),
                  )
                )}
              </View>
            )}
          </Animated.View>
        </ScrollView>

        {/* ═══ FAB "+" Button (Always visible on top of tasks and tab bar) ═══ */}
        <View
          pointerEvents="box-none"
          style={[styles.fabContainer, { bottom: bottomPadding + 16 }]}
        >
          <Pressable
            accessibilityLabel="Add new task"
            accessibilityRole="button"
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            style={({ pressed }) => [
              styles.fabWrapper,
              pressed && { transform: [{ scale: 0.92 }], opacity: 0.9 },
            ]}
            onPress={handleAddPress}
          >
            <LinearGradient
              colors={isLight ? ['#8B5CF6', '#7138D4'] : ['#A855F7', '#7C3AED']}
              end={{ x: 1, y: 1 }}
              start={{ x: 0, y: 0 }}
              style={styles.fab}
            >
              <Ionicons color="#FFFFFF" name="add" size={32} />
            </LinearGradient>
          </Pressable>
        </View>

        {/* ═══ BOTTOM SHEET (Sprint 2) ═══ */}
        <TaskBottomSheet editTask={editTask} visible={sheetVisible} onClose={handleSheetClose} />

        {/* ═══ MISSION COMPLETION CONFIRMATION MODAL ═══ */}
        <MissionCompletionModal
          visible={confirmTaskId !== null}
          onCancel={handleCancelConfirmation}
          onConfirm={handleConfirmCompletion}
        />
      </View>
    </>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg.void,
  },
  scrollContent: {
    paddingHorizontal: spacing.screenHorizontal,
    paddingTop: 16,
    paddingBottom: 120,
  },

  // ── Header (Preserved) ──
  header: {
    marginBottom: spacing.sectionGap,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  headerTextContainer: {
    flex: 1,
  },
  headerTitle: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 34,
    color: colors.text.primary,
    letterSpacing: 2,
  },
  headerSubtitle: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 14,
    color: colors.text.secondary,
    marginTop: 4,
  },

  // ── Summary Row (Preserved) ──
  summaryRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: spacing.sectionGap,
  },
  summaryCard: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },

  // ── Header Progress Bar (Sprint 5) ──
  progressBarContainer: {
    marginBottom: spacing.sectionGap,
    paddingHorizontal: 4,
  },
  progressBarTrack: {
    height: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: colors.semantic.success,
    borderRadius: 3,
  },

  // ── Tabs ──
  tabsContainer: {
    marginBottom: spacing.sectionGap,
  },

  // ── Content ──
  contentContainer: {
    // Content flows naturally below tabs
  },
  listContainer: {
    paddingBottom: spacing.screenVertical,
  },
  upcomingSection: {
    marginTop: spacing.sectionGap,
  },

  // ── Completed Dashboard (Sprint 5) ──
  dashboardSummary: {
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderRadius: radius.lg,
    padding: 16,
    marginBottom: spacing.sectionGap,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  dashboardTitle: {
    fontFamily: fontFamily.mono.semiBold,
    fontSize: 12,
    color: colors.text.muted,
    letterSpacing: 1,
    marginBottom: 16,
  },
  dashboardGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dashboardMetric: {
    alignItems: 'center',
    gap: 4,
  },
  dashboardMetricValue: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 24,
    color: colors.text.primary,
  },
  dashboardMetricLabel: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 11,
    color: colors.text.secondary,
  },

  // ── Empty States ──
  emptyText: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 14,
    color: colors.text.muted,
    textAlign: 'center',
    marginTop: spacing.sectionGap,
  },
  premiumEmptyState: {
    alignItems: 'center',
    paddingVertical: 40,
    paddingHorizontal: 20,
    backgroundColor: 'rgba(20, 16, 38, 0.6)',
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderColor: 'rgba(168, 85, 247, 0.25)',
    borderStyle: 'dashed',
    marginTop: 8,
  },
  emptyIcon: {
    fontSize: 32,
    marginBottom: 16,
    opacity: 0.8,
  },
  emptyTitle: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 18,
    color: colors.text.primary,
    letterSpacing: 1.5,
    marginBottom: 8,
  },
  emptyDescription: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 14,
    color: colors.text.secondary,
    textAlign: 'center',
    lineHeight: 20,
  },

  // ── FAB (Sprint 2) ──
  fabContainer: {
    position: 'absolute',
    right: 20,
    zIndex: 999,
    elevation: 20,
  },
  fabWrapper: {
    width: 58,
    height: 58,
    borderRadius: 29,
    shadowColor: '#8B5CF6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 10,
    elevation: 12,
  },
  fab: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.25)',
  },
});
