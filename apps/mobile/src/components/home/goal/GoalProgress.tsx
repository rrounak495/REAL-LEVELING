import React, { memo, useMemo } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { fontFamily, useTheme } from '@/theme';
import {
  MONTH_NAMES,
  WEEKDAY_NAMES,
  buildCompletedDateSet,
  generateMonthCalendarWeeks,
} from './streakCalendarUtils';

export interface GoalProgressProps {
  /** The year to display (default: current year) */
  year?: number;
  /** The month to display (0-11, default: current month) */
  month?: number;
  /** Set of completed date strings 'YYYY-MM-DD' */
  completedDates?: string[];
  /** Current streak count */
  currentStreak?: number;
  /** Longest streak count */
  longestStreak?: number;
  /** Last activity date string 'YYYY-MM-DD' */
  lastActiveDate?: string | null;
  /** Optional callback when user taps calendar header */
  onOpenHistory?: () => void;
  /** Optional callback for previous month navigation */
  onPrevMonth?: () => void;
  /** Optional callback for next month navigation */
  onNextMonth?: () => void;

  // Legacy props preserved for interface compatibility
  totalDays?: number;
  currentDay?: number;
  completedDays?: number;
  percentComplete?: number;
}

export const GoalProgress = memo(function GoalProgress({
  year,
  month,
  completedDates = [],
  currentStreak = 0,
  lastActiveDate,
  onOpenHistory,
  onPrevMonth,
  onNextMonth,
}: GoalProgressProps) {
  const { isLight } = useTheme();
  const today = useMemo(() => new Date(), []);
  const currentRealYear = today.getFullYear();
  const currentRealMonth = today.getMonth();

  const displayYear = year ?? currentRealYear;
  const displayMonth = month ?? currentRealMonth;

  const todayDateStr = useMemo(() => {
    const y = today.getFullYear();
    const m = String(today.getMonth() + 1).padStart(2, '0');
    const d = String(today.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }, [today]);

  // Build the authoritative completed date set, ensuring active streak continuity is covered
  const completedDateSet = useMemo(() => {
    return buildCompletedDateSet(completedDates, currentStreak, lastActiveDate);
  }, [completedDates, currentStreak, lastActiveDate]);

  // Compute month calendar days & 7-column weekday alignment (Sunday=0 to Saturday=6)
  const { daysInMonth, completedCount, percentComplete, weeks } = useMemo(() => {
    return generateMonthCalendarWeeks(
      displayYear,
      displayMonth,
      completedDateSet,
      todayDateStr,
      today,
    );
  }, [displayYear, displayMonth, completedDateSet, todayDateStr, today]);

  const monthName = MONTH_NAMES[displayMonth] || 'MONTH';

  return (
    <View style={styles.container}>
      {/* Month Title & Progress Meta Row with Nav Chevrons */}
      <View style={styles.metaRow}>
        <View style={styles.monthHeaderGroup}>
          {onPrevMonth && (
            <Pressable
              accessibilityHint="Navigates to previous month"
              accessibilityLabel="Previous month"
              accessibilityRole="button"
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              style={styles.monthNavBtn}
              onPress={onPrevMonth}
            >
              <Text style={styles.monthNavIcon}>‹</Text>
            </Pressable>
          )}

          <Pressable
            accessibilityHint="Opens annual streak history"
            accessibilityLabel={`${monthName} ${displayYear}: ${completedCount} of ${daysInMonth} days completed, ${percentComplete}%`}
            accessibilityRole="button"
            disabled={!onOpenHistory}
            onPress={onOpenHistory}
          >
            <Text style={[styles.monthNameText, isLight && { color: '#172033' }]}>
              {monthName} {displayYear}
            </Text>
          </Pressable>

          {onNextMonth && (
            <Pressable
              accessibilityHint="Navigates to next month"
              accessibilityLabel="Next month"
              accessibilityRole="button"
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              style={styles.monthNavBtn}
              onPress={onNextMonth}
            >
              <Text style={styles.monthNavIcon}>›</Text>
            </Pressable>
          )}

          <View style={styles.dayCounter}>
            <Text style={[styles.dayNumber, isLight && { color: '#536174' }]}>
              {completedCount}
            </Text>
            <Text style={[styles.dayTotal, isLight && { color: '#78869A' }]}>
              {' '}
              / {daysInMonth} DAYS
            </Text>
          </View>
        </View>

        <Text style={[styles.percentText, isLight && { color: '#7138D4' }]}>
          {percentComplete}%
        </Text>
      </View>

      {/* Weekday Header Row: S M T W T F S (Sun=0 to Sat=6) */}
      <View style={styles.weekdayRow}>
        {WEEKDAY_NAMES.map((w, index) => (
          <View key={index} style={styles.weekdayCol}>
            <Text style={[styles.weekdayText, isLight && { color: '#78869A' }]}>{w}</Text>
          </View>
        ))}
      </View>

      {/* 7-Column Days Grid (Week-Row Architecture: Guarantees 0 overflow / no 6-col wrap) */}
      <View style={styles.grid}>
        {weeks.map((week, weekIndex) => (
          <View key={`week-${weekIndex}`} style={styles.weekRow}>
            {week.map((item, dayIndex) => {
              if (!item) {
                return (
                  <View key={`empty-${weekIndex}-${dayIndex}`} style={styles.dayCol}>
                    <View style={styles.dayCellEmpty} />
                  </View>
                );
              }

              const { dayNumber, isCompleted, isToday, isFuture, isMissed } = item;

              let cellStyle = styles.dayCellFuture;
              let textStyle = styles.dayTextFuture;

              if (isCompleted) {
                cellStyle = isToday ? styles.dayCellTodayCompleted : styles.dayCellCompleted;
                textStyle = styles.dayTextCompleted;
              } else if (isToday) {
                cellStyle = styles.dayCellTodayPending;
                textStyle = styles.dayTextTodayPending;
              } else if (isMissed) {
                cellStyle = styles.dayCellMissed;
                textStyle = styles.dayTextMissed;
              } else if (isFuture) {
                cellStyle = styles.dayCellFuture;
                textStyle = styles.dayTextFuture;
              }

              const a11yStatus = isCompleted
                ? 'Completed'
                : isToday
                  ? 'Today pending'
                  : isMissed
                    ? 'Missed'
                    : 'Upcoming';

              return (
                <View key={`day-${dayNumber}`} style={styles.dayCol}>
                  <View
                    accessibilityLabel={`${monthName} ${dayNumber}: ${a11yStatus}`}
                    accessibilityRole="text"
                    style={[styles.dayCell, cellStyle]}
                  >
                    <Text style={[styles.dayText, textStyle]}>{dayNumber}</Text>
                  </View>
                </View>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  monthHeaderGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  monthNavBtn: {
    paddingHorizontal: 4,
    paddingVertical: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthNavIcon: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 16,
    color: '#A855F7',
    includeFontPadding: false,
    lineHeight: 18,
  },
  monthNameText: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 15,
    color: '#E0E7FF',
    letterSpacing: 1,
  },
  dayCounter: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginLeft: 2,
  },
  dayNumber: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 14,
    color: '#9CA3C8',
  },
  dayTotal: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 12,
    color: '#6B7280',
    letterSpacing: 0.5,
  },
  percentText: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 15,
    color: '#D76BF9',
    letterSpacing: 0.5,
  },
  weekdayRow: {
    flexDirection: 'row',
    marginBottom: 6,
    width: '100%',
  },
  weekdayCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekdayText: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 10,
    color: '#6B7280',
  },
  grid: {
    width: '100%',
  },
  weekRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    marginBottom: 5,
  },
  dayCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCell: {
    width: 21,
    height: 21,
    borderRadius: 10.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCellEmpty: {
    width: 21,
    height: 21,
  },
  dayCellCompleted: {
    backgroundColor: '#8B3CF7',
    shadowColor: '#8B3CF7',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.55,
    shadowRadius: 5,
    elevation: 3,
  },
  dayCellTodayCompleted: {
    backgroundColor: '#D76BF9',
    shadowColor: '#D76BF9',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.75,
    shadowRadius: 6,
    elevation: 4,
  },
  dayCellTodayPending: {
    backgroundColor: 'rgba(215, 107, 249, 0.15)',
    borderWidth: 1.5,
    borderColor: '#D76BF9',
  },
  dayCellMissed: {
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  dayCellFuture: {
    backgroundColor: 'transparent',
  },
  dayText: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 10,
  },
  dayTextCompleted: {
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
  dayTextTodayPending: {
    color: '#D76BF9',
    fontWeight: 'bold',
  },
  dayTextMissed: {
    color: '#64748B',
  },
  dayTextFuture: {
    color: '#334155',
  },
});
