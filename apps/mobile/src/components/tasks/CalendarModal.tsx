/**
 * CalendarModal.tsx — Custom Pure-JS Calendar Date Picker Modal
 *
 * Renders over the Add/Edit Task bottom sheet in dark void/purple card styling:
 * - Centered header ("Select Date") + close (✕) icon
 * - Month navigation (<, "December 2026 ▾", >) with inline Month/Year selector
 * - Weekday header (Sun .. Sat)
 * - 7-column local calendar grid (no UTC off-by-one; minimum date = today)
 * - Side-by-side Cancel & Confirm pill actions
 * - Smooth Reanimated fade/scale entrance (no exiting animations inside Modal)
 * - Tap-safe Pressable + inner View pattern (no NativeWind style callbacks)
 */
/* eslint-disable react-hooks/set-state-in-effect */
import React, { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { colors, fontFamily, radius, useTheme } from '@theme';
import { compareDayKeys, getLocalDayKey, isValidDateKey, parseLocalDayKey } from '@/utils/dateKey';

export interface CalendarModalProps {
  visible: boolean;
  selectedDate?: string | undefined;
  onConfirm: (dateKey: string) => void;
  onCancel: () => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

const FULL_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

interface GridCell {
  day: number;
  dateKey: string;
  isPast: boolean;
  isToday: boolean;
}

function buildCalendarWeeks(year: number, month: number, todayKey: string): (GridCell | null)[][] {
  const firstWeekday = new Date(year, month, 1).getDay(); // 0 = Sun
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells: (GridCell | null)[] = [];
  for (let i = 0; i < firstWeekday; i += 1) {
    cells.push(null);
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    const dateKey = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    cells.push({
      day,
      dateKey,
      isPast: compareDayKeys(dateKey, todayKey) < 0,
      isToday: dateKey === todayKey,
    });
  }
  while (cells.length % 7 !== 0) {
    cells.push(null);
  }

  const weeks: (GridCell | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) {
    weeks.push(cells.slice(i, i + 7));
  }
  return weeks;
}

export function CalendarModal({ visible, selectedDate, onConfirm, onCancel }: CalendarModalProps) {
  const { isLight } = useTheme();
  const [todayKey, setTodayKey] = useState<string>(() => getLocalDayKey());
  const [draftDateKey, setDraftDateKey] = useState<string>(() => getLocalDayKey());
  const [viewYear, setViewYear] = useState<number>(() => new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(() => new Date().getMonth());
  const [showMonthYearPicker, setShowMonthYearPicker] = useState(false);

  const [pressedControl, setPressedControl] = useState<string | null>(null);

  const overlayOpacity = useSharedValue(0);
  const cardScale = useSharedValue(0.94);

  useEffect(() => {
    if (!visible) {
      // eslint-disable-next-line react-hooks/immutability
      overlayOpacity.value = 0;
      // eslint-disable-next-line react-hooks/immutability
      cardScale.value = 0.94;
      setShowMonthYearPicker(false);
      return;
    }

    const freshTodayKey = getLocalDayKey();
    setTodayKey(freshTodayKey);

    const initialKey =
      isValidDateKey(selectedDate) && compareDayKeys(selectedDate, freshTodayKey) >= 0
        ? selectedDate
        : freshTodayKey;
    const parsed = parseLocalDayKey(initialKey);

    setDraftDateKey(initialKey);
    setViewYear(parsed.getFullYear());
    setViewMonth(parsed.getMonth());
    setShowMonthYearPicker(false);
    setPressedControl(null);

    overlayOpacity.value = withTiming(1, { duration: 180, easing: Easing.out(Easing.quad) });
    cardScale.value = withTiming(1, { duration: 190, easing: Easing.out(Easing.cubic) });
  }, [visible, selectedDate, overlayOpacity, cardScale]);

  const backdropAnimStyle = useAnimatedStyle(() => ({
    opacity: overlayOpacity.value,
  }));

  const cardAnimStyle = useAnimatedStyle(() => ({
    opacity: overlayOpacity.value,
    transform: [{ scale: cardScale.value }],
  }));

  const todayParsed = useMemo(() => parseLocalDayKey(todayKey), [todayKey]);
  const minYear = todayParsed.getFullYear();
  const minMonth = todayParsed.getMonth();

  const canGoPrevMonth = viewYear > minYear || (viewYear === minYear && viewMonth > minMonth);
  const canGoPrevPickerYear = viewYear > minYear;

  const weeks = useMemo(
    () => buildCalendarWeeks(viewYear, viewMonth, todayKey),
    [viewYear, viewMonth, todayKey],
  );

  const handlePrevMonth = () => {
    if (!canGoPrevMonth) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handlePrevPickerYear = () => {
    if (!canGoPrevPickerYear) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const nextYear = viewYear - 1;
    setViewYear(nextYear);
    if (nextYear === minYear && viewMonth < minMonth) {
      setViewMonth(minMonth);
    }
  };

  const handleNextPickerYear = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setViewYear((y) => y + 1);
  };

  const handleSelectDay = (cell: GridCell) => {
    if (cell.isPast) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setDraftDateKey(cell.dateKey);
  };

  const handleConfirmPress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const safeKey = compareDayKeys(draftDateKey, todayKey) < 0 ? todayKey : draftDateKey;
    onConfirm(safeKey);
  };

  if (!visible) return null;

  return (
    <Modal
      statusBarTranslucent
      transparent
      animationType="none"
      visible={visible}
      onRequestClose={onCancel}
    >
      <View style={styles.root}>
        {/* Dimmed Backdrop */}
        <Animated.View style={[styles.backdrop, backdropAnimStyle]}>
          <Pressable
            accessibilityLabel="Close calendar"
            style={styles.backdropTouch}
            onPress={onCancel}
          />
        </Animated.View>

        {/* Centered Calendar Card */}
        <Animated.View
          style={[
            styles.card,
            isLight && { backgroundColor: '#FFFFFF', borderColor: '#DDD6FE' },
            cardAnimStyle,
          ]}
        >
          {/* Header */}
          <View style={styles.header}>
            <Text style={[styles.title, isLight && { color: '#172033' }]}>Select Date</Text>
            <Pressable
              accessibilityLabel="Close calendar"
              accessibilityRole="button"
              hitSlop={10}
              style={styles.closeBtn}
              onPress={onCancel}
            >
              <Ionicons color={isLight ? '#475569' : '#CBD5E1'} name="close" size={22} />
            </Pressable>
          </View>

          {/* Month & Year Navigation */}
          <View style={styles.monthRow}>
            <Pressable
              accessibilityLabel="Previous month"
              accessibilityRole="button"
              disabled={!canGoPrevMonth}
              hitSlop={8}
              onPress={handlePrevMonth}
              onPressIn={() => setPressedControl('prev')}
              onPressOut={() => setPressedControl(null)}
            >
              <View
                pointerEvents="none"
                style={[
                  styles.navCircle,
                  isLight && { backgroundColor: '#F1F5F9', borderColor: '#CBD5E1' },
                  !canGoPrevMonth && styles.navCircleDisabled,
                  pressedControl === 'prev' && canGoPrevMonth && styles.pressedScale,
                ]}
              >
                <Ionicons color={isLight ? '#334155' : '#CBD5E1'} name="chevron-back" size={17} />
              </View>
            </Pressable>

            <Pressable
              accessibilityLabel="Choose month and year"
              accessibilityRole="button"
              hitSlop={8}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                setShowMonthYearPicker((prev) => !prev);
              }}
              onPressIn={() => setPressedControl('monthYear')}
              onPressOut={() => setPressedControl(null)}
            >
              <View
                pointerEvents="none"
                style={[
                  styles.monthDropdownBtn,
                  pressedControl === 'monthYear' && styles.pressedScale,
                ]}
              >
                <Text style={[styles.monthDropdownText, isLight && { color: '#172033' }]}>
                  {FULL_MONTHS[viewMonth]} {viewYear}
                </Text>
                <Ionicons
                  color={isLight ? '#475569' : '#CBD5E1'}
                  name={showMonthYearPicker ? 'caret-up' : 'caret-down'}
                  size={12}
                />
              </View>
            </Pressable>

            <Pressable
              accessibilityLabel="Next month"
              accessibilityRole="button"
              hitSlop={8}
              onPress={handleNextMonth}
              onPressIn={() => setPressedControl('next')}
              onPressOut={() => setPressedControl(null)}
            >
              <View
                pointerEvents="none"
                style={[
                  styles.navCircle,
                  isLight && { backgroundColor: '#F1F5F9', borderColor: '#CBD5E1' },
                  pressedControl === 'next' && styles.pressedScale,
                ]}
              >
                <Ionicons
                  color={isLight ? '#334155' : '#CBD5E1'}
                  name="chevron-forward"
                  size={17}
                />
              </View>
            </Pressable>
          </View>

          {showMonthYearPicker ? (
            <View style={styles.monthYearContainer}>
              {/* Year Stepper */}
              <View style={styles.yearRow}>
                <Pressable
                  accessibilityLabel="Previous year"
                  accessibilityRole="button"
                  disabled={!canGoPrevPickerYear}
                  hitSlop={8}
                  onPress={handlePrevPickerYear}
                >
                  <View
                    pointerEvents="none"
                    style={[
                      styles.yearNavBtn,
                      isLight && { backgroundColor: '#F1F5F9', borderColor: '#CBD5E1' },
                      !canGoPrevPickerYear && styles.navCircleDisabled,
                    ]}
                  >
                    <Ionicons
                      color={isLight ? '#334155' : '#CBD5E1'}
                      name="chevron-back"
                      size={16}
                    />
                  </View>
                </Pressable>

                <Text style={[styles.yearLabel, isLight && { color: '#172033' }]}>{viewYear}</Text>

                <Pressable
                  accessibilityLabel="Next year"
                  accessibilityRole="button"
                  hitSlop={8}
                  onPress={handleNextPickerYear}
                >
                  <View
                    pointerEvents="none"
                    style={[
                      styles.yearNavBtn,
                      isLight && { backgroundColor: '#F1F5F9', borderColor: '#CBD5E1' },
                    ]}
                  >
                    <Ionicons
                      color={isLight ? '#334155' : '#CBD5E1'}
                      name="chevron-forward"
                      size={16}
                    />
                  </View>
                </Pressable>
              </View>

              {/* 12-Month Grid */}
              <View style={styles.monthGrid}>
                {SHORT_MONTHS.map((label, mIdx) => {
                  const isDisabledMonth =
                    viewYear < minYear || (viewYear === minYear && mIdx < minMonth);
                  const isActiveMonth = mIdx === viewMonth;

                  return (
                    <Pressable
                      key={label}
                      accessibilityLabel={`${FULL_MONTHS[mIdx]} ${viewYear}`}
                      accessibilityRole="button"
                      disabled={isDisabledMonth}
                      style={styles.monthGridCell}
                      onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                        setViewMonth(mIdx);
                        setShowMonthYearPicker(false);
                      }}
                    >
                      <View
                        pointerEvents="none"
                        style={[
                          styles.monthGridPill,
                          isLight && { backgroundColor: '#F1F5F9', borderColor: '#E2E6EF' },
                          isActiveMonth && styles.monthGridPillSelected,
                          isDisabledMonth && styles.monthGridPillDisabled,
                        ]}
                      >
                        <Text
                          style={[
                            styles.monthGridText,
                            isLight && { color: '#334155' },
                            isActiveMonth && styles.monthGridTextSelected,
                            isDisabledMonth && styles.monthGridTextDisabled,
                          ]}
                        >
                          {label}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : (
            <>
              {/* Weekday Header */}
              <View style={styles.weekdayRow}>
                {WEEKDAYS.map((dayLabel) => (
                  <View key={dayLabel} style={styles.weekdayCell}>
                    <Text style={[styles.weekdayText, isLight && { color: '#64748B' }]}>
                      {dayLabel}
                    </Text>
                  </View>
                ))}
              </View>

              {/* Calendar Date Grid */}
              <View style={styles.grid}>
                {weeks.map((week, rowIdx) => (
                  <View key={`w-${rowIdx}`} style={styles.weekRow}>
                    {week.map((cell, colIdx) => {
                      if (!cell) {
                        return <View key={`empty-${rowIdx}-${colIdx}`} style={styles.dayCell} />;
                      }

                      const isSelected = cell.dateKey === draftDateKey;

                      return (
                        <Pressable
                          key={cell.dateKey}
                          accessibilityLabel={cell.dateKey}
                          accessibilityRole="button"
                          accessibilityState={{ selected: isSelected, disabled: cell.isPast }}
                          disabled={cell.isPast}
                          style={styles.dayCell}
                          onPress={() => handleSelectDay(cell)}
                        >
                          <View
                            pointerEvents="none"
                            style={[
                              styles.dayCircle,
                              cell.isToday &&
                                !isSelected && [
                                  styles.dayTodayRing,
                                  isLight && { borderColor: '#7138D4' },
                                ],
                              isSelected && styles.dayCircleSelected,
                            ]}
                          >
                            <Text
                              style={[
                                styles.dayText,
                                isLight && { color: '#1E293B' },
                                cell.isToday &&
                                  !isSelected && [
                                    styles.dayTodayText,
                                    isLight && { color: '#5B21B6' },
                                  ],
                                cell.isPast && [
                                  styles.dayTextPast,
                                  isLight && { color: '#CBD5E1' },
                                ],
                                isSelected && styles.dayTextSelected,
                              ]}
                            >
                              {cell.day}
                            </Text>
                          </View>
                        </Pressable>
                      );
                    })}
                  </View>
                ))}
              </View>
            </>
          )}

          {/* Footer Divider & Cancel/Confirm Actions */}
          <View style={[styles.footer, isLight && { borderTopColor: '#E2E6EF' }]}>
            <Pressable
              accessibilityLabel="Cancel"
              accessibilityRole="button"
              style={styles.footerBtnWrap}
              onPress={onCancel}
              onPressIn={() => setPressedControl('cancel')}
              onPressOut={() => setPressedControl(null)}
            >
              <View
                pointerEvents="none"
                style={[
                  styles.cancelBtn,
                  isLight && { backgroundColor: '#F1F5F9', borderColor: '#CBD5E1' },
                  pressedControl === 'cancel' && styles.pressedScale,
                ]}
              >
                <Text style={[styles.cancelText, isLight && { color: '#334155' }]}>Cancel</Text>
              </View>
            </Pressable>

            <Pressable
              accessibilityLabel="Confirm"
              accessibilityRole="button"
              style={styles.footerBtnWrap}
              onPress={handleConfirmPress}
              onPressIn={() => setPressedControl('confirm')}
              onPressOut={() => setPressedControl(null)}
            >
              <View
                pointerEvents="none"
                style={[styles.confirmBtn, pressedControl === 'confirm' && styles.pressedScale]}
              >
                <Text style={styles.confirmText}>Confirm</Text>
              </View>
            </Pressable>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(3, 3, 12, 0.78)',
  },
  backdropTouch: {
    flex: 1,
  },
  card: {
    width: '100%',
    maxWidth: 368,
    backgroundColor: '#121226',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(139, 60, 247, 0.34)',
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 20,
    shadowColor: colors.purple[500],
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 32,
    marginBottom: 16,
  },
  title: {
    fontFamily: fontFamily.exo2.bold,
    fontSize: 18,
    color: colors.text.primary,
    letterSpacing: 0.3,
  },
  closeBtn: {
    position: 'absolute',
    right: 0,
    top: 2,
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  navCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#1D1C36',
    borderWidth: 1,
    borderColor: 'rgba(139, 60, 247, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  navCircleDisabled: {
    opacity: 0.32,
  },
  monthDropdownBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  monthDropdownText: {
    fontFamily: fontFamily.exo2.bold,
    fontSize: 16,
    color: colors.text.primary,
    letterSpacing: 0.2,
  },
  weekdayRow: {
    flexDirection: 'row',
    marginBottom: 8,
  },
  weekdayCell: {
    width: '14.2857%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  weekdayText: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 12,
    color: colors.text.secondary,
  },
  grid: {
    marginBottom: 12,
  },
  weekRow: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  dayCell: {
    width: '14.2857%',
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayTodayRing: {
    borderWidth: 1.5,
    borderColor: colors.purple[400],
  },
  dayCircleSelected: {
    backgroundColor: colors.purple[500],
    borderWidth: 1,
    borderColor: colors.purple[300],
    shadowColor: colors.purple[500],
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.55,
    shadowRadius: 8,
    elevation: 6,
  },
  dayText: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 14,
    color: '#E2E8F0',
  },
  dayTodayText: {
    fontFamily: fontFamily.inter.bold,
    color: '#FFFFFF',
  },
  dayTextPast: {
    color: 'rgba(148, 163, 184, 0.32)',
  },
  dayTextSelected: {
    fontFamily: fontFamily.inter.bold,
    color: '#FFFFFF',
  },
  // ── Inline Month/Year Picker ──
  monthYearContainer: {
    paddingTop: 4,
    paddingBottom: 12,
  },
  yearRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    marginBottom: 14,
  },
  yearNavBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#1D1C36',
    borderWidth: 1,
    borderColor: 'rgba(139, 60, 247, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  yearLabel: {
    fontFamily: fontFamily.exo2.bold,
    fontSize: 17,
    color: colors.text.primary,
  },
  monthGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  monthGridCell: {
    width: '33.3333%',
    padding: 5,
  },
  monthGridPill: {
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: colors.bg.elevated,
    borderWidth: 1,
    borderColor: 'rgba(139, 60, 247, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthGridPillSelected: {
    backgroundColor: colors.purple[500],
    borderColor: colors.purple[400],
    elevation: 4,
  },
  monthGridPillDisabled: {
    opacity: 0.32,
  },
  monthGridText: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 13,
    color: '#E2E8F0',
  },
  monthGridTextSelected: {
    color: '#FFFFFF',
    fontFamily: fontFamily.inter.bold,
  },
  monthGridTextDisabled: {
    color: colors.text.disabled,
  },
  // ── Footer Actions ──
  footer: {
    flexDirection: 'row',
    gap: 12,
    paddingTop: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(139, 60, 247, 0.24)',
  },
  footerBtnWrap: {
    flex: 1,
  },
  cancelBtn: {
    height: 46,
    borderRadius: radius.pill,
    backgroundColor: '#191930',
    borderWidth: 1.25,
    borderColor: 'rgba(168, 85, 247, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: {
    fontFamily: fontFamily.exo2.bold,
    fontSize: 15,
    color: '#FFFFFF',
  },
  confirmBtn: {
    height: 46,
    borderRadius: radius.pill,
    backgroundColor: colors.purple[500],
    borderWidth: 1,
    borderColor: colors.purple[400],
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.purple[500],
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.45,
    shadowRadius: 8,
    elevation: 6,
  },
  confirmText: {
    fontFamily: fontFamily.exo2.bold,
    fontSize: 15,
    color: '#FFFFFF',
  },
  pressedScale: {
    opacity: 0.85,
    transform: [{ scale: 0.96 }],
  },
});
