import { View, ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import {
  HomeHeaderSection,
  GoalSection,
  ProgressSection,
  MissionBoardSection,
} from '@/components/home';
import { StreakRecoveryModal } from '@/components/system/StreakRecoveryModal';
import { useDashboardStore } from '@/store';
import { useBottomTabBarPadding } from '@/components/navigation/FloatingTabBar';
import { useRouter } from 'expo-router';
import { useAppTheme } from '@/theme';

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const bottomPadding = useBottomTabBarPadding();
  const { colors: themeColors, isLight } = useAppTheme();

  const goal = useDashboardStore((s) => s.goal);
  const goalProgress = useDashboardStore((s) => s.goalProgress);
  const progressData = useDashboardStore((s) => s.progressData);
  const missionBoardData = useDashboardStore((s) => s.missionBoardData);
  const hunterProfile = useDashboardStore((s) => s.hunterProfile);
  const streakState = useDashboardStore((s) => s.streakState);
  const streakHistoryDates = useDashboardStore((s) => s.streakHistoryDates);
  const initialize = useDashboardStore((s) => s.initialize);
  const startMission = useDashboardStore((s) => s.startMission);
  const pauseMission = useDashboardStore((s) => s.pauseMission);
  const resumeMission = useDashboardStore((s) => s.resumeMission);
  const completeMission = useDashboardStore((s) => s.completeMission);
  const updateMissionProgress = useDashboardStore((s) => s.updateMissionProgress);

  useEffect(() => {
    initialize();
  }, [initialize]);

  return (
    <View style={[styles.screen, { paddingTop: insets.top, backgroundColor: themeColors.bg.void }]}>
      <StatusBar style={isLight ? 'dark' : 'light'} />
      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomPadding + 36 }]}
        showsVerticalScrollIndicator={false}
        style={styles.scrollView}
      >
        {/* Phase 3 — Header */}
        <HomeHeaderSection
          onAvatarPress={() => router.push('/(app)/(tabs)/profile')}
          {...(hunterProfile?.level !== undefined ? { hunterLevel: hunterProfile.level } : {})}
          {...(hunterProfile?.xp !== undefined ? { currentXp: hunterProfile.xp } : {})}
          {...(hunterProfile?.xpRequired !== undefined
            ? { xpRequiredForNext: hunterProfile.xpRequired }
            : {})}
        />

        {/* Phase 4-7 — Main Content Sections */}
        <View style={styles.sectionsContainer}>
          <GoalSection
            {...(goal ? { goal } : {})}
            {...(goalProgress ? { progress: goalProgress } : {})}
            streakHistoryDates={streakHistoryDates}
            streakState={streakState}
          />
          <ProgressSection {...(progressData ? { data: progressData } : {})} />
          <MissionBoardSection
            {...(missionBoardData ? { data: missionBoardData } : {})}
            onComplete={completeMission}
            onPause={pauseMission}
            onResume={resumeMission}
            onStart={startMission}
            onUpdateProgress={updateMissionProgress}
            onViewDetails={(id) => router.push(`/mission/${id}`)}
          />
        </View>
      </ScrollView>
      <StreakRecoveryModal />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#03030A', // color.bg.void
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20, // spacing.screen.horizontal
    paddingTop: 8,
  },
  sectionsContainer: {
    marginTop: 32, // space.8 - visual break from header
    gap: 24, // spacing.section.gap - strict card rhythm
  },
});
