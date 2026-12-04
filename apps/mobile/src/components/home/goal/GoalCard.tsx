import React, { memo, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { GoalHeader } from './GoalHeader';
import { GoalContent } from './GoalContent';
import { GoalProgress as GoalProgressComponent } from './GoalProgress';
import { GoalFooter } from './GoalFooter';
import { AnnualStreakHistoryModal } from './AnnualStreakHistoryModal';
import type { Goal, GoalProgress } from '@/types/goal.types';
import { useAppTheme } from '@/theme';

export interface GoalCardProps {
  /** The currently active goal. */
  goal?: Goal;
  /** Progress data for the active goal. */
  progress?: GoalProgress;
  /** Streak data */
  streakState?: any;
  /** Array of completed dates 'YYYY-MM-DD' */
  streakHistoryDates?: string[];
  /** Callback fired when the user presses Edit/Menu. */
  onEditPress?: () => void;
}

export const GoalCard = memo(function GoalCard({
  goal,
  progress,
  streakState,
  streakHistoryDates = [],
  onEditPress,
}: GoalCardProps) {
  const { colors: themeColors, isLight } = useAppTheme();
  const [historyModalVisible, setHistoryModalVisible] = useState(false);

  const currentStreak = streakState?.current_streak ?? streakState?.currentDailyStreak ?? 0;
  const longestStreak = streakState?.longest_streak ?? streakState?.longestDailyStreak ?? 0;
  const lastActiveDate = streakState?.last_activity_date ?? streakState?.lastActiveDate ?? null;

  const [{ activeYear, activeMonth }, setActiveDate] = useState(() => {
    const d = new Date();
    return { activeYear: d.getFullYear(), activeMonth: d.getMonth() };
  });

  const streakSuffix = currentStreak === 1 ? 'Day' : 'Days';
  const title = goal?.title || `Active Streak: ${currentStreak} ${streakSuffix}`;
  const description =
    goal?.description || 'Maintain your daily streak to level up your leveler rank.';
  const statusMessage = progress?.statusMessage || 'Stay consistent. Every day counts.';

  const handlePrevMonth = () => {
    setActiveDate(({ activeYear: y, activeMonth: m }) =>
      m === 0 ? { activeYear: y - 1, activeMonth: 11 } : { activeYear: y, activeMonth: m - 1 },
    );
  };

  const handleNextMonth = () => {
    setActiveDate(({ activeYear: y, activeMonth: m }) =>
      m === 11 ? { activeYear: y + 1, activeMonth: 0 } : { activeYear: y, activeMonth: m + 1 },
    );
  };

  const handleOpenMenu = () => {
    setHistoryModalVisible(true);
    if (onEditPress) {
      onEditPress();
    }
  };

  return (
    <>
      <View
        accessibilityLabel={`Streak: ${currentStreak} ${streakSuffix}.`}
        accessibilityRole="summary"
        style={[
          styles.card,
          {
            backgroundColor: isLight ? themeColors.bg.surface : 'rgba(14, 14, 28, 0.7)',
            borderColor: isLight ? themeColors.border.subtle : 'rgba(139, 60, 247, 0.15)',
            borderTopColor: isLight ? themeColors.border.subtle : 'rgba(139, 60, 247, 0.25)',
          },
        ]}
      >
        <GoalHeader title="STREAK TRACKER" onEditPress={handleOpenMenu} />

        <GoalContent description={description} title={title} />

        <GoalProgressComponent
          completedDates={streakHistoryDates}
          currentStreak={currentStreak}
          lastActiveDate={lastActiveDate}
          longestStreak={longestStreak}
          month={activeMonth}
          year={activeYear}
          onNextMonth={handleNextMonth}
          onOpenHistory={handleOpenMenu}
          onPrevMonth={handlePrevMonth}
        />

        <GoalFooter statusMessage={statusMessage} />
      </View>

      <AnnualStreakHistoryModal
        completedDates={streakHistoryDates}
        currentStreak={currentStreak}
        initialMonth={activeMonth}
        initialYear={activeYear}
        lastActiveDate={lastActiveDate}
        longestStreak={longestStreak}
        visible={historyModalVisible}
        onClose={() => setHistoryModalVisible(false)}
        onSelectMonthForCard={(y, m) => {
          setActiveDate({ activeYear: y, activeMonth: m });
        }}
      />
    </>
  );
});

const styles = StyleSheet.create({
  card: {
    width: '100%',
    borderRadius: 20, // radius.xl for hero card
    backgroundColor: 'rgba(14, 14, 28, 0.7)', // glass.dark surface
    paddingHorizontal: 16, // space.4
    paddingTop: 16, // space.4
    paddingBottom: 16, // space.4
    borderWidth: 1,
    borderColor: 'rgba(139, 60, 247, 0.15)', // subtle glass border
    borderTopColor: 'rgba(139, 60, 247, 0.25)', // slight top reflection
  },
});
