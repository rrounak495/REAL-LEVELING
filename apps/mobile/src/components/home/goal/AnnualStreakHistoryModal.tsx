import React, { memo, useState, useMemo, useEffect } from 'react';
import { View, Text, StyleSheet, Modal, Pressable, ScrollView, Dimensions } from 'react-native';
import { fontFamily, useTheme } from '@/theme';
import {
  MONTH_NAMES,
  MONTH_SHORT,
  WEEKDAY_NAMES,
  buildCompletedDateSet,
  generateMonthCalendarWeeks,
} from './streakCalendarUtils';

export interface AnnualStreakHistoryModalProps {
  visible: boolean;
  onClose: () => void;
  completedDates?: string[];
  currentStreak?: number;
  longestStreak?: number;
  lastActiveDate?: string | null;
  initialMonth?: number; // 0-11
  initialYear?: number;
  onSelectMonthForCard?: (year: number, month: number) => void;
}

export const AnnualStreakHistoryModal = memo(function AnnualStreakHistoryModal({
  visible,
  onClose,
  completedDates = [],
  currentStreak = 0,
  longestStreak = 0,
  lastActiveDate,
  initialMonth,
  initialYear,
  onSelectMonthForCard,
}: AnnualStreakHistoryModalProps) {
  const { isLight } = useTheme();
  const today = useMemo(() => new Date(), []);
  const currentRealYear = today.getFullYear();
  const currentRealMonth = today.getMonth(); // 0-11
  const todayDateStr = useMemo(() => {
    const y = today.getFullYear();
    const m = String(today.getMonth() + 1).padStart(2, '0');
    const d = String(today.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }, [today]);

  const [selectedYear, setSelectedYear] = useState<number>(initialYear ?? currentRealYear);
  const [selectedMonth, setSelectedMonth] = useState<number>(initialMonth ?? currentRealMonth);

  // Synchronize modal state with card's active month/year whenever modal becomes visible
  useEffect(() => {
    if (visible) {
      if (initialYear !== undefined) setSelectedYear(initialYear);
      if (initialMonth !== undefined) setSelectedMonth(initialMonth);
    }
  }, [visible, initialYear, initialMonth]);

  // Set of completed date strings 'YYYY-MM-DD' with active streak continuity
  const completedDateSet = useMemo(() => {
    return buildCompletedDateSet(completedDates, currentStreak, lastActiveDate);
  }, [completedDates, currentStreak, lastActiveDate]);

  // Total completed days in the selected year
  const totalCompletedInYear = useMemo(() => {
    let count = 0;
    const yearPrefix = `${selectedYear}-`;
    for (const d of completedDateSet) {
      if (d.startsWith(yearPrefix)) count++;
    }
    return count;
  }, [completedDateSet, selectedYear]);

  // Calendar metrics & 7-column week-row layout for the selected month
  const {
    daysInMonth,
    completedCount: completedInMonth,
    percentComplete: monthPercent,
    weeks,
  } = useMemo(() => {
    return generateMonthCalendarWeeks(
      selectedYear,
      selectedMonth,
      completedDateSet,
      todayDateStr,
      today,
    );
  }, [selectedYear, selectedMonth, completedDateSet, todayDateStr, today]);

  const handleApplyToCard = () => {
    if (onSelectMonthForCard) {
      onSelectMonthForCard(selectedYear, selectedMonth);
    }
    onClose();
  };

  const handleResetToCurrent = () => {
    setSelectedYear(currentRealYear);
    setSelectedMonth(currentRealMonth);
  };

  if (!visible) return null;

  return (
    <Modal transparent animationType="fade" visible={visible} onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        {/* Dismiss on background tap */}
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

        <View
          style={[
            styles.containerCard,
            isLight && { backgroundColor: '#FFFFFF', borderColor: '#E2E6EF' },
          ]}
        >
          {/* Top Bar: Title & Close */}
          <View style={styles.headerRow}>
            <View>
              <Text style={[styles.kickerText, isLight && { color: '#7138D4' }]}>
                ANNUAL RECORD
              </Text>
              <Text style={[styles.titleText, isLight && { color: '#172033' }]}>
                Streak History
              </Text>
            </View>

            <Pressable
              accessibilityLabel="Close Streak History"
              accessibilityRole="button"
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              style={[styles.closeButton, isLight && { backgroundColor: '#F1F5F9' }]}
              onPress={onClose}
            >
              <Text style={[styles.closeIcon, isLight && { color: '#536174' }]}>✕</Text>
            </Pressable>
          </View>

          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* Year Selector Row */}
            <View style={styles.yearRow}>
              <Pressable
                accessibilityLabel="Previous Year"
                accessibilityRole="button"
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                style={[
                  styles.yearNavButton,
                  isLight && { backgroundColor: '#F1F5F9', borderColor: '#E2E6EF' },
                ]}
                onPress={() => setSelectedYear((y) => y - 1)}
              >
                <Text style={[styles.yearNavIcon, isLight && { color: '#7138D4' }]}>‹</Text>
              </Pressable>

              <Text style={[styles.yearText, isLight && { color: '#172033' }]}>{selectedYear}</Text>

              <Pressable
                accessibilityLabel="Next Year"
                accessibilityRole="button"
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                style={[
                  styles.yearNavButton,
                  isLight && { backgroundColor: '#F1F5F9', borderColor: '#E2E6EF' },
                ]}
                onPress={() => setSelectedYear((y) => y + 1)}
              >
                <Text style={[styles.yearNavIcon, isLight && { color: '#7138D4' }]}>›</Text>
              </Pressable>
            </View>

            {/* Annual Summary Stats Banner */}
            <View
              style={[
                styles.statsBanner,
                isLight && { backgroundColor: '#F6F7FB', borderColor: '#E2E6EF' },
              ]}
            >
              <View style={styles.statColumn}>
                <Text style={styles.statValue}>{currentStreak}</Text>
                <Text style={[styles.statLabel, isLight && { color: '#536174' }]}>
                  ACTIVE STREAK
                </Text>
              </View>

              <View style={[styles.statDivider, isLight && { backgroundColor: '#E2E6EF' }]} />

              <View style={styles.statColumn}>
                <Text style={styles.statValue}>{longestStreak}</Text>
                <Text style={[styles.statLabel, isLight && { color: '#536174' }]}>
                  LONGEST STREAK
                </Text>
              </View>

              <View style={[styles.statDivider, isLight && { backgroundColor: '#E2E6EF' }]} />

              <View style={styles.statColumn}>
                <Text style={[styles.statValue, { color: '#38BDF8' }]}>{totalCompletedInYear}</Text>
                <Text style={[styles.statLabel, isLight && { color: '#536174' }]}>
                  DAYS COMPLETED
                </Text>
              </View>
            </View>

            {/* 12-Month Selector Grid (4 cols x 3 rows) */}
            <View style={styles.monthSelectorSection}>
              <Text style={[styles.sectionSubtitle, isLight && { color: '#78869A' }]}>
                SELECT MONTH
              </Text>
              <View style={styles.monthGrid}>
                {MONTH_SHORT.map((name, index) => {
                  const isSelected = selectedMonth === index;
                  const isCurrent = selectedYear === currentRealYear && index === currentRealMonth;

                  return (
                    <Pressable
                      key={name}
                      accessibilityLabel={`Select ${MONTH_NAMES[index] ?? name}`}
                      accessibilityRole="button"
                      style={[
                        styles.monthChip,
                        isLight && { backgroundColor: '#F1F5F9', borderColor: '#E2E6EF' },
                        isSelected && styles.monthChipSelected,
                        isSelected &&
                          isLight && { backgroundColor: '#7138D4', borderColor: '#7138D4' },
                        !isSelected && isCurrent && styles.monthChipCurrent,
                      ]}
                      onPress={() => setSelectedMonth(index)}
                    >
                      <Text
                        style={[
                          styles.monthChipText,
                          isLight && { color: '#536174' },
                          isSelected && styles.monthChipTextSelected,
                          isSelected && { color: '#FFFFFF' },
                          !isSelected && isCurrent && styles.monthChipTextCurrent,
                        ]}
                      >
                        {name}
                      </Text>
                      {isCurrent && (
                        <View
                          style={[styles.currentDot, isSelected && { backgroundColor: '#FFFFFF' }]}
                        />
                      )}
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Calendar Detail for Selected Month */}
            <View
              style={[
                styles.calendarCard,
                isLight && { backgroundColor: '#F6F7FB', borderColor: '#E2E6EF' },
              ]}
            >
              {/* Month Header & Meta */}
              <View style={styles.calendarHeaderRow}>
                <Text style={[styles.monthTitle, isLight && { color: '#172033' }]}>
                  {(MONTH_NAMES[selectedMonth] ?? 'MONTH').toUpperCase()} {selectedYear}
                </Text>
                <View style={styles.monthProgressBadge}>
                  <Text style={styles.monthProgressText}>
                    {completedInMonth} / {daysInMonth} DAYS • {monthPercent}%
                  </Text>
                </View>
              </View>

              {/* Weekday Row */}
              <View style={styles.weekdayRow}>
                {WEEKDAY_NAMES.map((w, i) => (
                  <View key={i} style={styles.weekdayCol}>
                    <Text style={[styles.weekdayLabel, isLight && { color: '#78869A' }]}>{w}</Text>
                  </View>
                ))}
              </View>

              {/* Day Grid with Week-Row Architecture */}
              <View style={styles.dayGrid}>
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
                        cellStyle = isToday
                          ? styles.dayCellTodayCompleted
                          : styles.dayCellCompleted;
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

                      return (
                        <View key={`day-${dayNumber}`} style={styles.dayCol}>
                          <View style={[styles.dayCell, cellStyle]}>
                            <Text style={[styles.dayText, textStyle]}>{dayNumber}</Text>
                          </View>
                        </View>
                      );
                    })}
                  </View>
                ))}
              </View>

              {/* Legend */}
              <View style={styles.legendRow}>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: '#8B3CF7' }]} />
                  <Text style={[styles.legendLabel, isLight && { color: '#536174' }]}>
                    Completed
                  </Text>
                </View>
                <View style={styles.legendItem}>
                  <View
                    style={[
                      styles.legendDot,
                      {
                        backgroundColor: 'transparent',
                        borderColor: '#D76BF9',
                        borderWidth: 1.5,
                      },
                    ]}
                  />
                  <Text style={[styles.legendLabel, isLight && { color: '#536174' }]}>Today</Text>
                </View>
                <View style={styles.legendItem}>
                  <View
                    style={[
                      styles.legendDot,
                      { backgroundColor: isLight ? '#CBD5E1' : 'rgba(255, 255, 255, 0.08)' },
                    ]}
                  />
                  <Text style={[styles.legendLabel, isLight && { color: '#536174' }]}>Missed</Text>
                </View>
                <View style={styles.legendItem}>
                  <View
                    style={[
                      styles.legendDot,
                      { backgroundColor: isLight ? '#E2E8F0' : 'rgba(255, 255, 255, 0.02)' },
                    ]}
                  />
                  <Text style={[styles.legendLabel, isLight && { color: '#536174' }]}>
                    Upcoming
                  </Text>
                </View>
              </View>
            </View>

            {/* Quick Actions Footer */}
            <View style={styles.actionRow}>
              {(selectedMonth !== currentRealMonth || selectedYear !== currentRealYear) && (
                <Pressable
                  accessibilityRole="button"
                  style={[
                    styles.actionSecondaryButton,
                    isLight && { backgroundColor: '#F1F5F9', borderColor: '#E2E6EF' },
                  ]}
                  onPress={handleResetToCurrent}
                >
                  <Text style={[styles.actionSecondaryText, isLight && { color: '#536174' }]}>
                    Reset to Today
                  </Text>
                </Pressable>
              )}

              {onSelectMonthForCard && (
                <Pressable
                  accessibilityRole="button"
                  style={styles.actionPrimaryButton}
                  onPress={handleApplyToCard}
                >
                  <Text style={styles.actionPrimaryText}>View in Card</Text>
                </Pressable>
              )}
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
});

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

const styles = StyleSheet.create({
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(3, 3, 10, 0.88)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 24,
  },
  containerCard: {
    width: '100%',
    maxWidth: 420,
    maxHeight: SCREEN_HEIGHT * 0.88,
    backgroundColor: '#0E0E1E',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(139, 60, 247, 0.3)',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
    shadowColor: '#8B3CF7',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 20,
    elevation: 16,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  kickerText: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 11,
    color: '#9CA3C8',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
  titleText: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 26,
    color: '#F4F4FF',
    letterSpacing: 0.5,
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeIcon: {
    color: '#9CA3C8',
    fontSize: 16,
    fontWeight: 'bold',
  },
  scrollContent: {
    paddingBottom: 12,
  },
  yearRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    marginBottom: 14,
  },
  yearNavButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  yearNavIcon: {
    color: '#C4B5FD',
    fontSize: 20,
    fontFamily: fontFamily.rajdhani.bold,
    lineHeight: 22,
  },
  yearText: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 22,
    color: '#FFFFFF',
    letterSpacing: 1.5,
  },
  statsBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: 'rgba(20, 20, 38, 0.7)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(139, 60, 247, 0.15)',
    paddingVertical: 12,
    paddingHorizontal: 8,
    marginBottom: 16,
  },
  statColumn: {
    alignItems: 'center',
    flex: 1,
  },
  statDivider: {
    width: 1,
    height: 28,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  statValue: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 20,
    color: '#D76BF9',
    letterSpacing: 0.5,
  },
  statLabel: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 9,
    color: '#9CA3C8',
    letterSpacing: 0.8,
    marginTop: 2,
  },
  monthSelectorSection: {
    marginBottom: 16,
  },
  sectionSubtitle: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 10,
    color: '#6B7280',
    letterSpacing: 1,
    marginBottom: 8,
    textTransform: 'uppercase',
  },
  monthGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    justifyContent: 'space-between',
  },
  monthChip: {
    width: '23.5%',
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  monthChipSelected: {
    backgroundColor: '#8B3CF7',
    borderColor: '#A855F7',
    shadowColor: '#8B3CF7',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 6,
    elevation: 4,
  },
  monthChipCurrent: {
    borderColor: '#D76BF9',
    backgroundColor: 'rgba(215, 107, 249, 0.08)',
  },
  monthChipText: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 13,
    color: '#9CA3C8',
    letterSpacing: 0.5,
  },
  monthChipTextSelected: {
    color: '#FFFFFF',
  },
  monthChipTextCurrent: {
    color: '#D76BF9',
  },
  currentDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#D76BF9',
    position: 'absolute',
    bottom: 3,
  },
  calendarCard: {
    backgroundColor: 'rgba(16, 16, 32, 0.8)',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(139, 60, 247, 0.15)',
    padding: 14,
    marginBottom: 16,
  },
  calendarHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  monthTitle: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 18,
    color: '#F4F4FF',
    letterSpacing: 0.8,
  },
  monthProgressBadge: {
    backgroundColor: 'rgba(215, 107, 249, 0.1)',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: 'rgba(215, 107, 249, 0.25)',
  },
  monthProgressText: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 12,
    color: '#D76BF9',
    letterSpacing: 0.5,
  },
  weekdayRow: {
    flexDirection: 'row',
    marginBottom: 8,
  },
  weekdayCol: {
    flex: 1,
    alignItems: 'center',
  },
  weekdayLabel: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 11,
    color: '#6B7280',
  },
  dayGrid: {
    width: '100%',
  },
  weekRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    marginBottom: 8,
  },
  dayCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCell: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCellEmpty: {
    width: 28,
    height: 28,
  },
  dayCellCompleted: {
    backgroundColor: '#8B3CF7',
    shadowColor: '#8B3CF7',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 6,
    elevation: 3,
  },
  dayCellTodayCompleted: {
    backgroundColor: '#D76BF9',
    shadowColor: '#D76BF9',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 8,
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
    fontSize: 11,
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
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    marginTop: 14,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.05)',
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendLabel: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 10,
    color: '#9CA3C8',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    justifyContent: 'flex-end',
    marginTop: 4,
  },
  actionSecondaryButton: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionSecondaryText: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 14,
    color: '#9CA3C8',
    letterSpacing: 0.5,
  },
  actionPrimaryButton: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#8B3CF7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionPrimaryText: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 14,
    color: '#FFFFFF',
    letterSpacing: 0.8,
  },
});
