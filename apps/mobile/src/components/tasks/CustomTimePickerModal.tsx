/* eslint-disable react-hooks/set-state-in-effect */
import React, { useState, useEffect, useCallback } from 'react';
import { Modal, View, Text, Pressable, StyleSheet, ScrollView } from 'react-native';
import Animated, { FadeIn, SlideInDown } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { colors, fontFamily, radius, useTheme } from '@theme';
import { Button } from '@/components/ui/Button';
import {
  toCanonical24HourTime,
  parseCanonical24HourTime,
} from '@/features/quests/utils/resolveTaskReminderDate';

export interface CustomTimePickerModalProps {
  visible: boolean;
  initialTime?: string | undefined;
  onConfirm: (canonicalTime: string) => void;
  onCancel: () => void;
}

const HOURS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const MINUTE_PRESETS = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

export function CustomTimePickerModal({
  visible,
  initialTime,
  onConfirm,
  onCancel,
}: CustomTimePickerModalProps) {
  const { isLight } = useTheme();

  const [hour12, setHour12] = useState<number>(8);
  const [minute, setMinute] = useState<number>(0);
  const [period, setPeriod] = useState<'AM' | 'PM'>('AM');

  useEffect(() => {
    if (visible) {
      if (initialTime) {
        const parsed = parseCanonical24HourTime(initialTime);
        setHour12(parsed.hour12);
        setMinute(parsed.minute);
        setPeriod(parsed.period);
      } else {
        const now = new Date();
        const parsed = parseCanonical24HourTime(
          `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
        );
        setHour12(parsed.hour12);
        setMinute(parsed.minute);
        setPeriod(parsed.period);
      }
    }
  }, [visible, initialTime]);

  const handlePeriodChange = useCallback((newPeriod: 'AM' | 'PM') => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setPeriod(newPeriod);
  }, []);

  const handleHourSelect = useCallback((h: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setHour12(h);
  }, []);

  const handleMinuteSelect = useCallback((m: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setMinute(m);
  }, []);

  const handleIncrementMinute = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setMinute((prev) => (prev + 1) % 60);
  }, []);

  const handleDecrementMinute = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setMinute((prev) => (prev - 1 + 60) % 60);
  }, []);

  const handleConfirm = useCallback(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    const canonicalTime = toCanonical24HourTime(hour12, minute, period);
    onConfirm(canonicalTime);
  }, [hour12, minute, period, onConfirm]);

  if (!visible) return null;

  const displayHour = String(hour12).padStart(2, '0');
  const displayMinute = String(minute).padStart(2, '0');

  return (
    <Modal
      statusBarTranslucent
      transparent
      animationType="fade"
      visible={visible}
      onRequestClose={onCancel}
    >
      <Animated.View entering={FadeIn.duration(180)} style={styles.backdrop}>
        <Pressable accessibilityLabel="Close time picker" style={styles.scrim} onPress={onCancel} />
      </Animated.View>

      <View pointerEvents="box-none" style={styles.modalContainer}>
        <Animated.View
          entering={SlideInDown.springify().damping(22).stiffness(180)}
          style={[styles.card, isLight && { backgroundColor: '#FFFFFF', borderColor: '#CBD5E1' }]}
        >
          {/* Header */}
          <View style={styles.header}>
            <Text style={[styles.title, isLight && { color: '#172033' }]}>Select Time</Text>
            <Pressable hitSlop={12} onPress={onCancel}>
              <Text style={[styles.closeText, isLight && { color: '#64748B' }]}>Cancel</Text>
            </Pressable>
          </View>

          {/* Time Display with Large AM/PM Controls */}
          <View
            style={[
              styles.displayContainer,
              isLight && { backgroundColor: '#F8FAFC', borderColor: '#E2E8F0' },
            ]}
          >
            <View style={styles.timeDigitsRow}>
              <Text style={[styles.timeDigits, isLight && { color: '#172033' }]}>
                {displayHour}:{displayMinute}
              </Text>
            </View>

            {/* Prominent Large AM/PM Toggle Buttons */}
            <View style={styles.ampmToggleRow}>
              <Pressable
                accessibilityLabel="Select AM"
                accessibilityRole="button"
                accessibilityState={{ selected: period === 'AM' }}
                style={[
                  styles.ampmButton,
                  period === 'AM' && styles.ampmButtonActive,
                  period === 'AM' &&
                    isLight && { backgroundColor: '#7138D4', borderColor: '#7138D4' },
                  period !== 'AM' &&
                    isLight && { backgroundColor: '#F1F5F9', borderColor: '#CBD5E1' },
                ]}
                onPress={() => handlePeriodChange('AM')}
              >
                <Text
                  style={[
                    styles.ampmButtonText,
                    period === 'AM' && styles.ampmButtonTextActive,
                    period !== 'AM' && isLight && { color: '#64748B' },
                  ]}
                >
                  AM
                </Text>
              </Pressable>

              <Pressable
                accessibilityLabel="Select PM"
                accessibilityRole="button"
                accessibilityState={{ selected: period === 'PM' }}
                style={[
                  styles.ampmButton,
                  period === 'PM' && styles.ampmButtonActive,
                  period === 'PM' &&
                    isLight && { backgroundColor: '#7138D4', borderColor: '#7138D4' },
                  period !== 'PM' &&
                    isLight && { backgroundColor: '#F1F5F9', borderColor: '#CBD5E1' },
                ]}
                onPress={() => handlePeriodChange('PM')}
              >
                <Text
                  style={[
                    styles.ampmButtonText,
                    period === 'PM' && styles.ampmButtonTextActive,
                    period !== 'PM' && isLight && { color: '#64748B' },
                  ]}
                >
                  PM
                </Text>
              </Pressable>
            </View>
          </View>

          {/* Hours Section (Two 6-item rows for rock-solid stability) */}
          <View style={styles.section}>
            <Text style={[styles.sectionLabel, isLight && { color: '#64748B' }]}>HOUR</Text>
            <View style={styles.hourRow}>
              {HOURS.slice(0, 6).map((h) => {
                const isSelected = hour12 === h;
                return (
                  <Pressable
                    key={h}
                    accessibilityLabel={`Hour ${h}`}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                    style={[
                      styles.cellButton,
                      isSelected && styles.cellButtonActive,
                      isSelected && isLight && { backgroundColor: '#7138D4' },
                      !isSelected &&
                        isLight && { backgroundColor: '#F1F5F9', borderColor: '#E2E8F0' },
                    ]}
                    onPress={() => handleHourSelect(h)}
                  >
                    <Text
                      style={[
                        styles.cellButtonText,
                        isSelected && styles.cellButtonTextActive,
                        !isSelected && isLight && { color: '#334155' },
                      ]}
                    >
                      {h}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={[styles.hourRow, { marginTop: 8 }]}>
              {HOURS.slice(6, 12).map((h) => {
                const isSelected = hour12 === h;
                return (
                  <Pressable
                    key={h}
                    accessibilityLabel={`Hour ${h}`}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                    style={[
                      styles.cellButton,
                      isSelected && styles.cellButtonActive,
                      isSelected && isLight && { backgroundColor: '#7138D4' },
                      !isSelected &&
                        isLight && { backgroundColor: '#F1F5F9', borderColor: '#E2E8F0' },
                    ]}
                    onPress={() => handleHourSelect(h)}
                  >
                    <Text
                      style={[
                        styles.cellButtonText,
                        isSelected && styles.cellButtonTextActive,
                        !isSelected && isLight && { color: '#334155' },
                      ]}
                    >
                      {h}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Minutes Section with Presets & Steppers */}
          <View style={styles.section}>
            <View style={styles.minuteHeaderRow}>
              <Text style={[styles.sectionLabel, isLight && { color: '#64748B' }]}>MINUTE</Text>
              <View style={styles.stepperRow}>
                <Pressable
                  accessibilityLabel="Decrease minute"
                  hitSlop={8}
                  style={[styles.stepperBtn, isLight && { backgroundColor: '#E2E8F0' }]}
                  onPress={handleDecrementMinute}
                >
                  <Text style={[styles.stepperBtnText, isLight && { color: '#172033' }]}>−</Text>
                </Pressable>
                <Text style={[styles.stepperValueText, isLight && { color: '#172033' }]}>
                  :{displayMinute}
                </Text>
                <Pressable
                  accessibilityLabel="Increase minute"
                  hitSlop={8}
                  style={[styles.stepperBtn, isLight && { backgroundColor: '#E2E8F0' }]}
                  onPress={handleIncrementMinute}
                >
                  <Text style={[styles.stepperBtnText, isLight && { color: '#172033' }]}>+</Text>
                </Pressable>
              </View>
            </View>
            <ScrollView
              horizontal
              contentContainerStyle={styles.minuteScrollContent}
              showsHorizontalScrollIndicator={false}
            >
              {MINUTE_PRESETS.map((m) => {
                const isSelected = minute === m;
                const mLabel = String(m).padStart(2, '0');
                return (
                  <Pressable
                    key={m}
                    accessibilityLabel={`Minute ${mLabel}`}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                    style={[
                      styles.minutePresetBtn,
                      isSelected && styles.cellButtonActive,
                      isSelected && isLight && { backgroundColor: '#7138D4' },
                      !isSelected &&
                        isLight && { backgroundColor: '#F1F5F9', borderColor: '#E2E8F0' },
                    ]}
                    onPress={() => handleMinuteSelect(m)}
                  >
                    <Text
                      style={[
                        styles.minutePresetText,
                        isSelected && styles.cellButtonTextActive,
                        !isSelected && isLight && { color: '#334155' },
                      ]}
                    >
                      :{mLabel}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          {/* Confirm Button */}
          <View style={styles.actions}>
            <Button size="lg" variant="primary" onPress={handleConfirm}>
              Confirm Time
            </Button>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(3, 3, 10, 0.75)',
    zIndex: 1,
  },
  scrim: {
    flex: 1,
  },
  modalContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
    zIndex: 2,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: '#161926',
    borderRadius: radius['2xl'],
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.25)',
    padding: 20,
    shadowColor: '#8B5CF6',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 24,
    elevation: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    fontFamily: fontFamily.exo2.bold,
    fontSize: 18,
    color: '#F8FAFC',
    letterSpacing: 0.5,
  },
  closeText: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 14,
    color: colors.text.muted,
  },
  displayContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#1E2235',
    borderRadius: radius.xl,
    paddingHorizontal: 20,
    paddingVertical: 14,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.2)',
  },
  timeDigitsRow: {
    flex: 1,
  },
  timeDigits: {
    fontFamily: fontFamily.mono.semiBold,
    fontSize: 34,
    color: '#FFFFFF',
    letterSpacing: 1.5,
  },
  ampmToggleRow: {
    flexDirection: 'row',
    gap: 8,
  },
  ampmButton: {
    minWidth: 54,
    height: 44,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    backgroundColor: '#262A40',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.15)',
  },
  ampmButtonActive: {
    backgroundColor: '#8B5CF6',
    borderColor: '#A78BFA',
    shadowColor: '#8B5CF6',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 6,
  },
  ampmButtonText: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 15,
    color: '#94A3B8',
  },
  ampmButtonTextActive: {
    color: '#FFFFFF',
  },
  section: {
    marginBottom: 16,
  },
  sectionLabel: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 11,
    color: '#94A3B8',
    letterSpacing: 1.2,
    marginBottom: 8,
  },
  hourRow: {
    flexDirection: 'row',
    gap: 6,
  },
  cellButton: {
    flex: 1,
    height: 42,
    backgroundColor: '#1E2235',
    borderRadius: radius.md,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.12)',
  },
  cellButtonActive: {
    backgroundColor: '#8B5CF6',
    borderColor: '#C4B5FD',
  },
  cellButtonText: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 14,
    color: '#E2E8F0',
  },
  cellButtonTextActive: {
    color: '#FFFFFF',
    fontFamily: fontFamily.inter.bold,
  },
  minuteHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stepperBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#262A40',
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepperBtnText: {
    fontSize: 16,
    color: '#FFFFFF',
    fontWeight: 'bold',
    marginTop: -2,
  },
  stepperValueText: {
    fontFamily: fontFamily.mono.semiBold,
    fontSize: 14,
    color: '#A78BFA',
  },
  minuteScrollContent: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 2,
  },
  minutePresetBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#1E2235',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.12)',
  },
  minutePresetText: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 13,
    color: '#CBD5E1',
  },
  actions: {
    marginTop: 8,
  },
});
