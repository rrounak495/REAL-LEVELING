import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Modal,
  View,
  Text,
  Pressable,
  StyleSheet,
  Alert,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import Animated, { FadeIn, SlideInDown } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AlarmClock, ShieldAlert, Clock, BellRing, ChevronRight } from 'lucide-react-native';
import { fontFamily, useTheme } from '@/theme';
import { type TaskRepeat } from '@/types/task.types';
import {
  computeAlarmModalLayoutMetrics,
  formatAlarmPreviewLabel,
  formatCanonical24Hour,
  normalizeRingtoneSelection,
  validateAlarmTime,
} from '@/features/quests/services/taskAlarmLogic';
import { taskAlarmService } from '@/features/quests/services/taskAlarmService';

export interface PhoneAlarmModalProps {
  visible: boolean;
  taskId: string;
  taskTitle: string;
  repeat: TaskRepeat;
  initialHour?: number;
  initialMinute?: number;
  initialRingtoneUri?: string | null;
  initialRingtoneTitle?: string | null;
  onSuccess: (result: {
    canonicalTime: string;
    hour: number;
    minute: number;
    exact: boolean;
    nextTriggerAtMs: number;
    ringtoneUri: string | null;
    ringtoneTitle: string | null;
  }) => void;
  onCancel: () => void;
}

const HOURS_12 = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const HOURS_24 = Array.from({ length: 24 }, (_, idx) => idx);
const MINUTE_PRESETS = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

export function PhoneAlarmModal(props: PhoneAlarmModalProps) {
  if (!props.visible) return null;
  return <PhoneAlarmModalContent {...props} />;
}

function PhoneAlarmModalContent({
  visible,
  taskId,
  taskTitle,
  repeat,
  initialHour = 8,
  initialMinute = 0,
  initialRingtoneUri = null,
  initialRingtoneTitle = null,
  onSuccess,
  onCancel,
}: PhoneAlarmModalProps) {
  const { isLight } = useTheme();
  const insets = useSafeAreaInsets();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();

  const [use24Hour, setUse24Hour] = useState(
    () => taskAlarmService.getCached24HourFormat() ?? false,
  );
  const [hour24, setHour24] = useState(() => Math.max(0, Math.min(23, Math.floor(initialHour))));
  const [minute, setMinute] = useState(() => Math.max(0, Math.min(59, Math.floor(initialMinute))));
  const [ringtoneUri, setRingtoneUri] = useState<string | null>(
    () => normalizeRingtoneSelection(initialRingtoneUri, initialRingtoneTitle).ringtoneUri,
  );
  const [ringtoneTitle, setRingtoneTitle] = useState<string | null>(
    () => normalizeRingtoneSelection(initialRingtoneUri, initialRingtoneTitle).ringtoneTitle,
  );
  const hasPickedRingtoneRef = useRef(false);
  const isMountedRef = useRef(true);
  const [isPickingRingtone, setIsPickingRingtone] = useState(false);
  const isPickingRingtoneRef = useRef(false);
  const [isScheduling, setIsScheduling] = useState(false);
  const isSchedulingRef = useRef(false);
  const [permissionNotice, setPermissionNotice] = useState<{
    kind: 'exact_alarm' | 'notification' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (hasPickedRingtoneRef.current) return;
    const normalized = normalizeRingtoneSelection(initialRingtoneUri, initialRingtoneTitle);
    setRingtoneUri(normalized.ringtoneUri);
    setRingtoneTitle(normalized.ringtoneTitle);
  }, [initialRingtoneUri, initialRingtoneTitle]);

  useEffect(() => {
    void taskAlarmService.isDevice24HourFormat().then((is24) => {
      if (isMountedRef.current) setUse24Hour(is24);
    });
  }, []);

  // Verify persisted custom ringtone is still accessible on device (safe fallback to default if deleted/revoked)
  useEffect(() => {
    let active = true;
    const savedUri = ringtoneUri;
    if (!savedUri) return;

    void taskAlarmService.validateRingtoneUri(savedUri).then((check) => {
      if (!active) return;
      if (!check.valid) {
        setRingtoneUri(null);
        setRingtoneTitle(null);
      } else if (check.title) {
        setRingtoneTitle(check.title);
      }
    });

    return () => {
      active = false;
    };
  }, [ringtoneUri]);

  const layout = useMemo(
    () =>
      computeAlarmModalLayoutMetrics({
        windowWidth,
        windowHeight,
        topInset: insets.top,
        bottomInset: insets.bottom,
        use24Hour,
        hasNotice: Boolean(permissionNotice),
      }),
    [windowWidth, windowHeight, insets.top, insets.bottom, use24Hour, permissionNotice],
  );

  const hour12 = hour24 % 12 || 12;
  const period: 'AM' | 'PM' = hour24 >= 12 ? 'PM' : 'AM';
  const localTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Local Time';
  const ringtoneSelection = normalizeRingtoneSelection(ringtoneUri, ringtoneTitle);

  const handleSelectHour12 = useCallback(
    (h12: number) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      if (period === 'AM') {
        setHour24(h12 === 12 ? 0 : h12);
      } else {
        setHour24(h12 === 12 ? 12 : h12 + 12);
      }
    },
    [period],
  );

  const handleSelectHour24 = useCallback((h24: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setHour24(h24);
  }, []);

  const handleTogglePeriod = useCallback(
    (nextPeriod: 'AM' | 'PM') => {
      if (nextPeriod === period) return;
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      setHour24((prev) => (nextPeriod === 'PM' ? (prev % 12) + 12 : prev % 12));
    },
    [period],
  );

  const handleSelectMinute = useCallback((m: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setMinute(m);
  }, []);

  const stepMinute = useCallback((delta: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setMinute((prev) => (prev + delta + 60) % 60);
  }, []);

  const handlePickRingtone = useCallback(async () => {
    if (isPickingRingtoneRef.current || isSchedulingRef.current) return;
    isPickingRingtoneRef.current = true;
    setIsPickingRingtone(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});

    try {
      const picked = await taskAlarmService.openRingtonePicker(ringtoneUri);
      if (!isMountedRef.current) return;
      if (picked.cancelled) {
        return;
      }
      if (picked.unavailable) {
        setPermissionNotice({
          kind: 'error',
          message:
            picked.error ||
            'System ringtone picker is unavailable; default alarm sound will be used.',
        });
        return;
      }
      hasPickedRingtoneRef.current = true;
      if (picked.isDefault || !picked.uri) {
        setRingtoneUri(null);
        setRingtoneTitle(null);
      } else {
        setRingtoneUri(picked.uri);
        setRingtoneTitle(picked.title);
      }
      setPermissionNotice(null);
    } finally {
      isPickingRingtoneRef.current = false;
      if (isMountedRef.current) {
        setIsPickingRingtone(false);
      }
    }
  }, [ringtoneUri]);

  const executeSchedule = useCallback(
    async (allowInexactFallback: boolean) => {
      if (isSchedulingRef.current) return;
      const validation = validateAlarmTime(hour24, minute);
      if (!validation.valid) {
        setPermissionNotice({
          kind: 'error',
          message: validation.reason || 'Please select a valid alarm time.',
        });
        return;
      }

      isSchedulingRef.current = true;
      setIsScheduling(true);
      setPermissionNotice(null);

      try {
        const result = await taskAlarmService.scheduleTaskAlarm({
          taskId,
          title: taskTitle.trim() || 'Real Leveling Task',
          hour: hour24,
          minute,
          repeat,
          allowInexactFallback,
          ringtoneUri: ringtoneSelection.ringtoneUri,
          ringtoneTitle: ringtoneSelection.ringtoneTitle,
        });

        if (!isMountedRef.current) return;

        if (!result.scheduled) {
          if (result.reason === 'EXACT_ALARM_PERMISSION_REQUIRED') {
            setPermissionNotice({
              kind: 'exact_alarm',
              message:
                'Android requires "Alarms & reminders" permission for exact alarms. Enable it in Settings or use an approximate alarm.',
            });
          } else if (result.reason === 'NOTIFICATION_PERMISSION_DENIED') {
            setPermissionNotice({
              kind: 'notification',
              message:
                'Notification permission is required so your phone alarm can ring and alert you cleanly.',
            });
          } else {
            setPermissionNotice({
              kind: 'error',
              message:
                result.reason || 'Android could not schedule the phone alarm. Please try again.',
            });
          }
          return;
        }

        const canonicalTime = formatCanonical24Hour(hour24, minute);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        onSuccess({
          canonicalTime,
          hour: hour24,
          minute,
          exact: result.exact,
          nextTriggerAtMs: result.nextTriggerAtMs,
          ringtoneUri: ringtoneSelection.ringtoneUri,
          ringtoneTitle: ringtoneSelection.ringtoneTitle,
        });
        Alert.alert('Phone Alarm Scheduled Successfully');
      } catch (err: any) {
        if (isMountedRef.current) {
          setPermissionNotice({
            kind: 'error',
            message:
              err?.message || 'Android could not schedule the phone alarm. Please try again.',
          });
        }
      } finally {
        isSchedulingRef.current = false;
        if (isMountedRef.current) {
          setIsScheduling(false);
        }
      }
    },
    [
      hour24,
      minute,
      repeat,
      taskId,
      taskTitle,
      ringtoneSelection.ringtoneUri,
      ringtoneSelection.ringtoneTitle,
      onSuccess,
    ],
  );

  const handleSafeCancel = useCallback(() => {
    if (isSchedulingRef.current || isPickingRingtoneRef.current) return;
    onCancel();
  }, [onCancel]);

  const displayHour = String(use24Hour ? hour24 : hour12).padStart(2, '0');
  const displayMinute = String(minute).padStart(2, '0');
  const previewText = formatAlarmPreviewLabel(hour24, minute, repeat, use24Hour);
  const topSafePadding = Math.max(insets.top + 8, 12);
  const bottomSafePadding = Math.max(insets.bottom + 8, 12);

  return (
    <Modal
      statusBarTranslucent
      transparent
      animationType="fade"
      visible={visible}
      onRequestClose={handleSafeCancel}
    >
      <Animated.View entering={FadeIn.duration(180)} style={styles.backdrop}>
        <Pressable
          accessibilityLabel="Close phone alarm popup"
          disabled={isScheduling || isPickingRingtone}
          style={styles.scrim}
          onPress={handleSafeCancel}
        />
      </Animated.View>

      <View
        pointerEvents="box-none"
        style={[
          styles.modalContainer,
          { paddingTop: topSafePadding, paddingBottom: bottomSafePadding },
        ]}
      >
        <Animated.View
          entering={SlideInDown.springify().damping(22).stiffness(180)}
          style={[
            styles.card,
            {
              width: layout.cardWidth,
              maxHeight: layout.availableHeight,
              paddingHorizontal: layout.cardPaddingHorizontal,
              paddingVertical: layout.cardPaddingVertical,
            },
            isLight && { backgroundColor: '#FFFFFF', borderColor: '#CBD5E1' },
          ]}
        >
          {/* Header */}
          <View style={[styles.header, { marginBottom: layout.sectionGap }]}>
            <View style={styles.headerLeft}>
              <View style={[styles.iconBadge, isLight && { backgroundColor: '#EDE9FE' }]}>
                <AlarmClock color={isLight ? '#7138D4' : '#C084FC'} size={18} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.title, isLight && { color: '#172033' }]}>Set Phone Alarm</Text>
                <Text
                  numberOfLines={1}
                  style={[styles.timezoneSub, isLight && { color: '#64748B' }]}
                >
                  {localTimezone}
                </Text>
              </View>
            </View>
            <Pressable
              accessibilityLabel="Cancel"
              disabled={isScheduling || isPickingRingtone}
              hitSlop={10}
              onPress={handleSafeCancel}
            >
              <Text style={[styles.closeText, isLight && { color: '#64748B' }]}>✕</Text>
            </Pressable>
          </View>

          {/* Time Display + AM/PM Selector */}
          <View
            style={[
              styles.displayBox,
              layout.isCompactHeight && styles.displayBoxCompact,
              isLight && { backgroundColor: '#F8FAFC', borderColor: '#E2E8F0' },
            ]}
          >
            <Text
              style={[
                styles.timeDigits,
                layout.isCompactHeight && { fontSize: 31 },
                isLight && { color: '#172033' },
              ]}
            >
              {displayHour}:{displayMinute}
            </Text>

            {!use24Hour ? (
              <View style={styles.ampmRow}>
                {(['AM', 'PM'] as const).map((item) => {
                  const selected = period === item;
                  return (
                    <Pressable
                      key={item}
                      accessibilityLabel={`Select ${item}`}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      style={[
                        styles.ampmBtn,
                        layout.isCompactHeight && styles.ampmBtnCompact,
                        selected && styles.ampmBtnActive,
                        !selected &&
                          isLight && { backgroundColor: '#F1F5F9', borderColor: '#CBD5E1' },
                      ]}
                      onPress={() => handleTogglePeriod(item)}
                    >
                      <Text
                        style={[
                          styles.ampmText,
                          selected && styles.ampmTextActive,
                          !selected && isLight && { color: '#64748B' },
                        ]}
                      >
                        {item}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : (
              <View style={styles.formatPill}>
                <Clock color="#A855F7" size={14} />
                <Text style={styles.formatPillText}>24H</Text>
              </View>
            )}
          </View>

          {/* Selected alarm date & time preview */}
          <Text
            numberOfLines={1}
            style={[
              styles.previewLabel,
              { marginBottom: layout.sectionGap },
              isLight && { color: '#5B21B6' },
            ]}
          >
            {previewText}
          </Text>

          {/* Hour Selection Grid (6 columns, non-scrolling) */}
          <View style={{ marginBottom: layout.sectionGap }}>
            <Text style={[styles.sectionLabel, isLight && { color: '#536174' }]}>HOUR</Text>
            <View style={[styles.gridSixCol, { rowGap: layout.rowGap }]}>
              {(use24Hour ? HOURS_24 : HOURS_12).map((h) => {
                const selected = use24Hour ? hour24 === h : hour12 === h;
                return (
                  <Pressable
                    key={h}
                    accessibilityLabel={`Hour ${h}`}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    style={[
                      styles.chipSixCol,
                      { height: layout.chipHeight },
                      isLight && { backgroundColor: '#F1F5F9', borderColor: '#E2E8F0' },
                      selected && styles.chipSelected,
                    ]}
                    onPress={() => (use24Hour ? handleSelectHour24(h) : handleSelectHour12(h))}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        layout.isCompactHeight && { fontSize: 13 },
                        isLight && { color: '#1E293B' },
                        selected && styles.chipTextSelected,
                      ]}
                    >
                      {String(h).padStart(2, '0')}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Minute Selection Grid (6 columns, non-scrolling) */}
          <View style={{ marginBottom: layout.sectionGap }}>
            <View style={styles.minuteHeader}>
              <Text style={[styles.sectionLabelNoMargin, isLight && { color: '#536174' }]}>
                MINUTE
              </Text>
              <View style={styles.stepperRow}>
                <Pressable
                  accessibilityLabel="Decrease minute"
                  hitSlop={6}
                  style={[styles.stepBtn, isLight && { backgroundColor: '#F1F5F9' }]}
                  onPress={() => stepMinute(-1)}
                >
                  <Text style={[styles.stepBtnText, isLight && { color: '#1E293B' }]}>−1m</Text>
                </Pressable>
                <Pressable
                  accessibilityLabel="Increase minute"
                  hitSlop={6}
                  style={[styles.stepBtn, isLight && { backgroundColor: '#F1F5F9' }]}
                  onPress={() => stepMinute(1)}
                >
                  <Text style={[styles.stepBtnText, isLight && { color: '#1E293B' }]}>+1m</Text>
                </Pressable>
              </View>
            </View>

            <View style={[styles.gridSixCol, { rowGap: layout.rowGap }]}>
              {MINUTE_PRESETS.map((m) => {
                const selected = minute === m;
                return (
                  <Pressable
                    key={m}
                    accessibilityLabel={`Minute ${m}`}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    style={[
                      styles.chipSixCol,
                      { height: layout.chipHeight },
                      isLight && { backgroundColor: '#F1F5F9', borderColor: '#E2E8F0' },
                      selected && styles.chipSelected,
                    ]}
                    onPress={() => handleSelectMinute(m)}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        layout.isCompactHeight && { fontSize: 13 },
                        isLight && { color: '#1E293B' },
                        selected && styles.chipTextSelected,
                      ]}
                    >
                      :{String(m).padStart(2, '0')}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Set Ringtone Section */}
          <Pressable
            accessibilityLabel="Set Ringtone"
            accessibilityRole="button"
            disabled={isPickingRingtone || isScheduling}
            style={[
              styles.ringtoneCard,
              { marginBottom: layout.sectionGap },
              isLight && { backgroundColor: '#F8FAFC', borderColor: '#CBD5E1' },
            ]}
            onPress={() => {
              void handlePickRingtone();
            }}
          >
            <View style={styles.ringtoneLeft}>
              <View style={[styles.ringtoneIconBadge, isLight && { backgroundColor: '#EDE9FE' }]}>
                <BellRing color={isLight ? '#7138D4' : '#C084FC'} size={16} />
              </View>
              <View style={styles.ringtoneTextWrap}>
                <Text style={[styles.ringtoneTitle, isLight && { color: '#172033' }]}>
                  Set Ringtone
                </Text>
                <Text
                  numberOfLines={1}
                  style={[styles.ringtoneSubtitle, isLight && { color: '#64748B' }]}
                >
                  Choose your alarm ringtone
                </Text>
              </View>
            </View>

            <View style={styles.ringtoneRight}>
              <View
                style={[
                  styles.ringtoneValuePill,
                  ringtoneSelection.ringtoneUri && styles.ringtoneValuePillCustom,
                  isLight && {
                    backgroundColor: ringtoneSelection.ringtoneUri ? '#EDE9FE' : '#F1F5F9',
                    borderColor: ringtoneSelection.ringtoneUri ? '#C4B5FD' : '#CBD5E1',
                  },
                ]}
              >
                <Text
                  numberOfLines={1}
                  style={[
                    styles.ringtoneValueText,
                    ringtoneSelection.ringtoneUri && styles.ringtoneValueTextCustom,
                    isLight && {
                      color: ringtoneSelection.ringtoneUri ? '#5B21B6' : '#475569',
                    },
                  ]}
                >
                  {ringtoneSelection.displayLabel}
                </Text>
              </View>
              {isPickingRingtone ? (
                <ActivityIndicator color="#A855F7" size="small" />
              ) : (
                <ChevronRight color={isLight ? '#64748B' : '#94A3B8'} size={16} />
              )}
            </View>
          </Pressable>

          {/* Permission Explanation & Explicit Fallback */}
          {permissionNotice ? (
            <View style={[styles.noticeCard, { marginBottom: layout.sectionGap }]}>
              <View style={styles.noticeHeader}>
                <ShieldAlert color="#FBBF24" size={15} />
                <Text style={styles.noticeText}>{permissionNotice.message}</Text>
              </View>
              {permissionNotice.kind === 'exact_alarm' ? (
                <View style={styles.noticeActions}>
                  <Pressable
                    style={styles.noticePrimaryBtn}
                    onPress={() => {
                      void taskAlarmService.openExactAlarmSettings();
                    }}
                  >
                    <Text adjustsFontSizeToFit numberOfLines={1} style={styles.noticePrimaryText}>
                      Open Alarm Permission
                    </Text>
                  </Pressable>
                  <Pressable
                    style={styles.noticeSecondaryBtn}
                    onPress={() => {
                      void executeSchedule(true);
                    }}
                  >
                    <Text adjustsFontSizeToFit numberOfLines={1} style={styles.noticeSecondaryText}>
                      Use Approximate Alarm
                    </Text>
                  </Pressable>
                </View>
              ) : null}
            </View>
          ) : null}

          {/* Footer Actions */}
          <View style={styles.footerRow}>
            <Pressable
              accessibilityLabel="Cancel"
              accessibilityRole="button"
              disabled={isScheduling || isPickingRingtone}
              style={[
                styles.cancelBtn,
                isLight && { backgroundColor: '#F1F5F9', borderColor: '#CBD5E1' },
              ]}
              onPress={handleSafeCancel}
            >
              <Text style={[styles.cancelText, isLight && { color: '#475569' }]}>Cancel</Text>
            </Pressable>

            <Pressable
              accessibilityLabel="Set Alarm"
              accessibilityRole="button"
              disabled={isScheduling}
              style={[styles.confirmWrapper, isScheduling && { opacity: 0.7 }]}
              onPress={() => {
                void executeSchedule(false);
              }}
            >
              <LinearGradient
                colors={['#8B3CF7', '#6366F1']}
                end={{ x: 1, y: 0.5 }}
                start={{ x: 0, y: 0.5 }}
                style={styles.confirmGradient}
              >
                {isScheduling ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.confirmText}>Set Alarm</Text>
                )}
              </LinearGradient>
            </Pressable>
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
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(3, 5, 16, 0.84)',
  },
  scrim: {
    flex: 1,
  },
  modalContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 10,
  },
  card: {
    backgroundColor: '#0B1022',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.38)',
    shadowColor: '#8B3CF7',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.32,
    shadowRadius: 24,
    elevation: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  iconBadge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(139, 60, 247, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(168, 85, 247, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 17,
    color: '#FFFFFF',
  },
  timezoneSub: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 1,
  },
  closeText: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 18,
    color: '#94A3B8',
    paddingHorizontal: 6,
  },
  displayBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#121833',
    borderWidth: 1,
    borderColor: 'rgba(99, 102, 241, 0.35)',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 10,
    marginBottom: 6,
  },
  displayBoxCompact: {
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  timeDigits: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 34,
    color: '#FFFFFF',
    letterSpacing: 1.5,
  },
  ampmRow: {
    flexDirection: 'row',
    gap: 7,
  },
  ampmBtn: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#192246',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.25)',
  },
  ampmBtnCompact: {
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  ampmBtnActive: {
    backgroundColor: '#8B3CF7',
    borderColor: '#C084FC',
  },
  ampmText: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 13.5,
    color: '#94A3B8',
  },
  ampmTextActive: {
    color: '#FFFFFF',
  },
  formatPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: 'rgba(139, 60, 247, 0.16)',
  },
  formatPillText: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 12,
    color: '#C084FC',
  },
  previewLabel: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 12,
    color: '#C4B5FD',
    textAlign: 'center',
  },
  sectionLabel: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 11,
    color: '#94A3B8',
    letterSpacing: 1.3,
    marginBottom: 6,
  },
  sectionLabelNoMargin: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 11,
    color: '#94A3B8',
    letterSpacing: 1.3,
  },
  minuteHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  stepperRow: {
    flexDirection: 'row',
    gap: 7,
  },
  stepBtn: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 8,
    backgroundColor: '#182040',
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.28)',
  },
  stepBtnText: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 11.5,
    color: '#C4B5FD',
  },
  gridSixCol: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  chipSixCol: {
    width: '15.3%',
    borderRadius: 10,
    backgroundColor: '#131A35',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipSelected: {
    backgroundColor: '#8B3CF7',
    borderColor: '#C084FC',
  },
  chipText: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 13.5,
    color: '#E2E8F0',
  },
  chipTextSelected: {
    color: '#FFFFFF',
  },
  ringtoneCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#121833',
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.32)',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 9,
    gap: 10,
  },
  ringtoneLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  ringtoneIconBadge: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: 'rgba(139, 60, 247, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(168, 85, 247, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringtoneTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  ringtoneTitle: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 13.5,
    color: '#FFFFFF',
  },
  ringtoneSubtitle: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 11.5,
    color: '#94A3B8',
    marginTop: 1,
  },
  ringtoneRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: '42%',
  },
  ringtoneValuePill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: '#192246',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.25)',
    maxWidth: 130,
  },
  ringtoneValuePillCustom: {
    backgroundColor: 'rgba(139, 60, 247, 0.22)',
    borderColor: 'rgba(192, 132, 252, 0.5)',
  },
  ringtoneValueText: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 11.5,
    color: '#CBD5E1',
  },
  ringtoneValueTextCustom: {
    color: '#E9D5FF',
  },
  noticeCard: {
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.35)',
    borderRadius: 12,
    padding: 9,
  },
  noticeHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  noticeText: {
    flex: 1,
    fontFamily: fontFamily.inter.regular,
    fontSize: 11.5,
    lineHeight: 16,
    color: '#FDE68A',
  },
  noticeActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 7,
  },
  noticePrimaryBtn: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#D97706',
    alignItems: 'center',
  },
  noticePrimaryText: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 11.5,
    color: '#FFFFFF',
  },
  noticeSecondaryBtn: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
  },
  noticeSecondaryText: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 11.5,
    color: '#FDE68A',
  },
  footerRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
  },
  cancelBtn: {
    flex: 1,
    height: 44,
    borderRadius: 13,
    backgroundColor: '#151B34',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 14,
    color: '#CBD5E1',
  },
  confirmWrapper: {
    flex: 1.4,
    height: 44,
    borderRadius: 13,
    overflow: 'hidden',
  },
  confirmGradient: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmText: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 14.5,
    color: '#FFFFFF',
  },
});
