/* eslint-disable react-hooks/refs */
/* eslint-disable react-hooks/set-state-in-effect */
/**
 * TaskBottomSheet.tsx — Premium Add/Edit Task Bottom Sheet
 *
 * Sprint 2 UI + Sprint 3 CRUD
 * Full bottom sheet experience matching Reference Image 3.
 * Now connected to real Zustand store for create/edit/delete.
 *
 * Features:
 * - Spring slide-up animation + fade backdrop
 * - Drag indicator handle
 * - Swipe-down to dismiss (via PanResponder)
 * - Backdrop tap to dismiss
 * - Keyboard-aware layout
 * - Add mode vs Edit mode (real CRUD)
 * - TaskInput + TimeChipGroup + RepeatChipGroup + auto XP
 * - Primary gradient CTA (disabled when name empty)
 * - Delete with confirmation dialog
 */
import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  Modal,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  PanResponder,
  ScrollView,
  Pressable,
  TextInput,
  useWindowDimensions,
  Keyboard,
  Alert,
} from 'react-native';
import * as Crypto from 'expo-crypto';
import Animated, { FadeIn, SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TaskInput } from './TaskInput';
import { TimeChipGroup, type TimeSlot } from './TimeChipGroup';
import { RepeatChipGroup, type RepeatOption } from './RepeatChipGroup';
import { CustomTimePickerModal } from './CustomTimePickerModal';
import { CalendarModal } from './CalendarModal';
import { PhoneAlarmModal } from './PhoneAlarmModal';
import { Button } from '@/components/ui/Button';
import { DeleteConfirmDialog } from './DeleteConfirmDialog';
import * as Haptics from 'expo-haptics';
import {
  useCreateTask,
  useUpdateTask,
  useDeleteTask,
} from '@/features/quests/hooks/useMissionQueries';
import { colors, fontFamily, radius, spacing, useTheme } from '@theme';
import { type CustomTask, type TaskRepeat, type TaskReminderMode } from '@/types/task.types';
import { formatTaskTimeDisplay } from '@/features/quests/utils/resolveTaskReminderDate';
import { extractHourMinuteFromTask } from '@/features/quests/services/taskAlarmLogic';
import { taskAlarmService } from '@/features/quests/services/taskAlarmService';
import {
  compareDayKeys,
  formatShortDateLabel,
  getLocalDayKey,
  isValidDateKey,
} from '@/utils/dateKey';

// ── Types ─────────────────────────────────────────────────────────────────────

interface TaskBottomSheetProps {
  visible: boolean;
  onClose: () => void;
  /** If provided, opens in Edit Mode with this task's real data. */
  editTask?: CustomTask | null;
}

// ── Main Bottom Sheet ─────────────────────────────────────────────────────────

export function TaskBottomSheet({ visible, onClose, editTask }: TaskBottomSheetProps) {
  const { isLight } = useTheme();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const isEditMode = Boolean(editTask);

  const topSafeInset = Math.max(insets.top, 24);
  const bottomSafeInset = Math.max(insets.bottom, 16);
  // Maximum sheet height so top clears status bar while keeping ESTIMATED XP visible on all phones
  const maxSheetHeight = Math.min(windowHeight * 0.92, windowHeight - topSafeInset - 12);

  // ── Form State ──
  const [taskName, setTaskName] = useState('');
  const [notes, setNotes] = useState('');
  const [timeSlot, setTimeSlot] = useState<TimeSlot>('morning');
  const [customTime, setCustomTime] = useState<string | undefined>(undefined);
  const [repeatOption, setRepeatOption] = useState<RepeatOption>('once');
  const [scheduledDate, setScheduledDate] = useState<string | undefined>(undefined);
  const [reminderMode, setReminderMode] = useState<TaskReminderMode>('notification');
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [showCalendarModal, setShowCalendarModal] = useState(false);
  const [showPhoneAlarmModal, setShowPhoneAlarmModal] = useState(false);
  const [alarmIsExact, setAlarmIsExact] = useState(true);
  const [alarmRingtoneUri, setAlarmRingtoneUri] = useState<string | null>(null);
  const [alarmRingtoneTitle, setAlarmRingtoneTitle] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const isSubmittingRef = useRef(false);
  const formSessionIdRef = useRef<string>(Crypto.randomUUID());
  const draftAlarmScheduledRef = useRef(false);
  const alarmConfirmedRef = useRef(false);
  const initialEditRingtoneRef = useRef<{ uri: string | null; title: string | null }>({
    uri: null,
    title: null,
  });

  // ── Mutations ──
  const createTaskMutation = useCreateTask();
  const updateTaskMutation = useUpdateTask();
  const deleteTaskMutation = useDeleteTask();

  // In authoritative specification: All user-created custom tasks award exactly 10 XP on completion (0 on create)
  const estimatedXp = 10;

  // ── Populate edit mode / reset form on open & close ──
  useEffect(() => {
    let isEffectActive = true;

    if (!visible) {
      isSubmittingRef.current = false;
      initialEditRingtoneRef.current = { uri: null, title: null };
      setIsSubmitting(false);
      setShowTimePicker(false);
      setShowCalendarModal(false);
      setShowPhoneAlarmModal(false);
      setShowDeleteConfirm(false);
      setValidationError(null);
      return () => {
        isEffectActive = false;
      };
    }

    if (editTask) {
      setTaskName(editTask.title || '');
      setNotes(
        editTask.notes ?? (editTask as any).description ?? (editTask as any).metadata?.notes ?? '',
      );
      const rawSlot = editTask.timeSlot ?? (editTask as any).metadata?.timeSlot ?? 'morning';
      setTimeSlot(rawSlot as TimeSlot);
      setCustomTime(editTask.customTime ?? (editTask as any).metadata?.customTime);
      const rawRepeat = editTask.repeat ?? (editTask as any).metadata?.repeat ?? 'once';
      // Map legacy 'weekdays' tasks safely to 'daily' in UI while preserving 'date' and 'once'
      const normalizedRepeat: RepeatOption =
        rawRepeat === 'date'
          ? 'date'
          : rawRepeat === 'daily' || rawRepeat === 'weekdays'
            ? 'daily'
            : 'once';
      const rawScheduledDate = editTask.scheduledDate ?? (editTask as any).metadata?.scheduledDate;
      const validScheduledDate =
        normalizedRepeat === 'date' && isValidDateKey(rawScheduledDate)
          ? rawScheduledDate
          : undefined;
      setRepeatOption(normalizedRepeat);
      setScheduledDate(validScheduledDate);
      const rawMode =
        editTask.reminderMode ?? (editTask as any).metadata?.reminderMode ?? 'notification';
      const isEditFutureDate =
        normalizedRepeat === 'date' &&
        isValidDateKey(validScheduledDate) &&
        compareDayKeys(validScheduledDate, getLocalDayKey()) > 0;
      setReminderMode(rawMode as TaskReminderMode);
      setAlarmIsExact((editTask as any).metadata?.alarmExact !== false);
      const savedUri =
        typeof (editTask as any).metadata?.alarmRingtoneUri === 'string'
          ? (editTask as any).metadata.alarmRingtoneUri.trim() || null
          : null;
      const savedTitle =
        savedUri && typeof (editTask as any).metadata?.alarmRingtoneTitle === 'string'
          ? (editTask as any).metadata.alarmRingtoneTitle.trim() || null
          : null;
      initialEditRingtoneRef.current = { uri: savedUri, title: savedTitle };
      setAlarmRingtoneUri(savedUri);
      setAlarmRingtoneTitle(savedTitle);
      if (rawMode === 'alarm' && !savedUri) {
        void taskAlarmService.getSavedAlarmRingtone(editTask.id).then((nativeSaved) => {
          if (!isEffectActive) return;
          if (nativeSaved.uri) {
            initialEditRingtoneRef.current = { uri: nativeSaved.uri, title: nativeSaved.title };
            setAlarmRingtoneUri(nativeSaved.uri);
            setAlarmRingtoneTitle(nativeSaved.title);
          }
        });
      }
      draftAlarmScheduledRef.current = false;
      alarmConfirmedRef.current = rawMode === 'alarm' && !isEditFutureDate;
    } else {
      // Reset for add mode with a fresh idempotent UUID session
      formSessionIdRef.current = Crypto.randomUUID();
      draftAlarmScheduledRef.current = false;
      alarmConfirmedRef.current = false;
      initialEditRingtoneRef.current = { uri: null, title: null };
      setTaskName('');
      setNotes('');
      setTimeSlot('morning');
      setCustomTime(undefined);
      setRepeatOption('once');
      setScheduledDate(undefined);
      setReminderMode('notification');
      setAlarmIsExact(true);
      setAlarmRingtoneUri(null);
      setAlarmRingtoneTitle(null);
    }
    isSubmittingRef.current = false;
    setIsSubmitting(false);
    setShowTimePicker(false);
    setShowCalendarModal(false);
    setShowPhoneAlarmModal(false);
    setValidationError(null);
    setShowDeleteConfirm(false);

    return () => {
      isEffectActive = false;
    };
  }, [editTask, visible]);

  const handleCloseSheet = useCallback(() => {
    // Prevent dismissing mid-save/delete so in-flight mutations and alarm state stay coherent
    if (isSubmittingRef.current) {
      return;
    }
    if (draftAlarmScheduledRef.current) {
      draftAlarmScheduledRef.current = false;
      if (!isEditMode) {
        void taskAlarmService.cancelTaskAlarm(formSessionIdRef.current);
      } else if (editTask) {
        const prevMode = editTask.reminderMode ?? (editTask as any).metadata?.reminderMode;
        if (prevMode === 'alarm') {
          const prevSlot = editTask.timeSlot ?? (editTask as any).metadata?.timeSlot ?? 'morning';
          const prevCustomTime = editTask.customTime ?? (editTask as any).metadata?.customTime;
          const prevRepeat = (editTask.repeat ??
            (editTask as any).metadata?.repeat ??
            'once') as TaskRepeat;
          const { hour, minute } = extractHourMinuteFromTask(prevSlot, prevCustomTime);
          void taskAlarmService.scheduleTaskAlarm({
            taskId: editTask.id,
            title: editTask.title || 'Task Reminder',
            hour,
            minute,
            repeat: prevRepeat,
            allowInexactFallback: (editTask as any).metadata?.alarmExact === false,
            ringtoneUri:
              (editTask as any).metadata?.alarmRingtoneUri ??
              initialEditRingtoneRef.current.uri ??
              null,
            ringtoneTitle:
              (editTask as any).metadata?.alarmRingtoneTitle ??
              initialEditRingtoneRef.current.title ??
              null,
          });
        } else {
          void taskAlarmService.cancelTaskAlarm(editTask.id);
        }
      }
    }
    onClose();
  }, [isEditMode, editTask, onClose]);

  // Keep panResponder calling the latest handleCloseSheet without stale edit/draft closures
  const handleCloseSheetRef = useRef(handleCloseSheet);
  handleCloseSheetRef.current = handleCloseSheet;

  // ── Swipe-to-dismiss ──
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, gestureState) => {
        // Only capture vertical downward swipes on the drag handle area
        return gestureState.dy > 10 && Math.abs(gestureState.dx) < 30;
      },
      onPanResponderTerminationRequest: () => true,
      onPanResponderRelease: (_, gestureState) => {
        if (gestureState.dy > 80) {
          handleCloseSheetRef.current();
        }
      },
    }),
  ).current;

  const isFutureDateTask =
    repeatOption === 'date' &&
    isValidDateKey(scheduledDate) &&
    compareDayKeys(scheduledDate, getLocalDayKey()) > 0;

  const handleSelectTimeSlot = useCallback((slot: TimeSlot) => {
    setTimeSlot(slot);
    if (slot !== 'custom') {
      setCustomTime(undefined);
    }
  }, []);

  const handleSelectRepeat = useCallback(
    (option: RepeatOption) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      setRepeatOption(option);
      if (option !== 'date') {
        setScheduledDate(undefined);
        // If user toggled Phone Alarm on a future date (no PhoneAlarmModal shown) then switched back, revert to notification
        if (reminderMode === 'alarm' && !alarmConfirmedRef.current) {
          setReminderMode('notification');
        }
      }
    },
    [reminderMode],
  );

  const handleSelectDate = useCallback(
    (dateKey: string) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      setScheduledDate(dateKey);
      setRepeatOption('date');
      if (compareDayKeys(dateKey, getLocalDayKey()) > 0) {
        alarmConfirmedRef.current = false;
        if (!isEditMode && draftAlarmScheduledRef.current) {
          draftAlarmScheduledRef.current = false;
          void taskAlarmService.cancelTaskAlarm(formSessionIdRef.current);
        }
      }
    },
    [isEditMode],
  );

  const handleSelectNotificationMode = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    alarmConfirmedRef.current = false;
    if (!isEditMode && draftAlarmScheduledRef.current) {
      draftAlarmScheduledRef.current = false;
      void taskAlarmService.cancelTaskAlarm(formSessionIdRef.current);
    }
    setReminderMode('notification');
    setShowTimePicker(true);
  }, [isEditMode]);

  const notificationTimeLabel =
    reminderMode === 'notification' && timeSlot === 'custom' && customTime
      ? (formatTaskTimeDisplay(customTime) || customTime).replace(/^0(?=\d:)/, '')
      : null;

  const handleOpenPhoneAlarmPopup = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (isFutureDateTask) {
      // Android ACTION_SET_ALARM cannot schedule a future calendar date; keep UI mode feedback with clear helper
      setReminderMode('alarm');
      return;
    }
    setShowPhoneAlarmModal(true);
  }, [isFutureDateTask]);

  // ── CRUD Handlers ──
  const handleSave = useCallback(async () => {
    Keyboard.dismiss();
    if (isSubmittingRef.current) {
      return;
    }
    const title = taskName.trim();
    if (!title) {
      setValidationError('Please enter a task title');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
      return;
    }
    if (repeatOption === 'date' && !isValidDateKey(scheduledDate)) {
      setValidationError('Please select a valid date');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
      return;
    }
    setValidationError(null);

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});

    const trimmedNotes = notes.trim();
    const effectiveCustomTime = timeSlot === 'custom' ? customTime : undefined;
    const effectiveRepeat: TaskRepeat = repeatOption;
    const effectiveScheduledDate = effectiveRepeat === 'date' ? scheduledDate : undefined;
    const modeToSave: TaskReminderMode =
      Platform.OS === 'android' && !isFutureDateTask ? reminderMode : 'notification';

    try {
      if (isEditMode && editTask) {
        await updateTaskMutation.mutateAsync({
          taskId: editTask.id,
          payload: {
            title,
            notes: trimmedNotes || null,
            timeSlot,
            customTime: effectiveCustomTime ?? null,
            repeat: effectiveRepeat,
            scheduledDate: effectiveScheduledDate,
            reminderMode: modeToSave,
            allowInexactAlarmFallback: !alarmIsExact,
            alarmRingtoneUri: modeToSave === 'alarm' ? alarmRingtoneUri : null,
            alarmRingtoneTitle: modeToSave === 'alarm' ? alarmRingtoneTitle : null,
            xp_reward: estimatedXp,
          },
        });
      } else {
        await createTaskMutation.mutateAsync({
          id: formSessionIdRef.current,
          title,
          notes: trimmedNotes || undefined,
          timeSlot,
          customTime: effectiveCustomTime,
          repeat: effectiveRepeat,
          scheduledDate: effectiveScheduledDate,
          reminderMode: modeToSave,
          allowInexactAlarmFallback: !alarmIsExact,
          alarmRingtoneUri: modeToSave === 'alarm' ? alarmRingtoneUri : null,
          alarmRingtoneTitle: modeToSave === 'alarm' ? alarmRingtoneTitle : null,
          xp_reward: estimatedXp,
        });
      }

      // Task persisted cleanly; clear draft flag and close modal
      draftAlarmScheduledRef.current = false;
      onClose();
    } catch (err: any) {
      console.error('[TaskBottomSheet] Save failed:', err);
      createTaskMutation.reset();
      updateTaskMutation.reset();
      Alert.alert('Save Failed', err?.message || 'Could not save task. Please try again.');
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  }, [
    taskName,
    notes,
    timeSlot,
    customTime,
    repeatOption,
    scheduledDate,
    isFutureDateTask,
    reminderMode,
    alarmIsExact,
    alarmRingtoneUri,
    alarmRingtoneTitle,
    estimatedXp,
    isEditMode,
    editTask,
    createTaskMutation,
    updateTaskMutation,
    onClose,
  ]);

  const handleDeletePress = useCallback(() => {
    setShowDeleteConfirm(true);
  }, []);

  const handleDeleteConfirm = useCallback(async () => {
    if (isSubmittingRef.current || deleteTaskMutation.isPending) return;
    isSubmittingRef.current = true;
    setIsSubmitting(true);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});

    try {
      if (editTask) {
        await deleteTaskMutation.mutateAsync(editTask.id);
      }
      setShowDeleteConfirm(false);
      onClose();
    } catch (err: any) {
      console.error('[TaskBottomSheet] Delete failed:', err);
      deleteTaskMutation.reset();
      Alert.alert('Delete Failed', err?.message || 'Failed to delete task. Please try again.');
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  }, [editTask, deleteTaskMutation, onClose]);

  const handleDeleteCancel = useCallback(() => {
    setShowDeleteConfirm(false);
  }, []);

  if (!visible) return null;

  return (
    <>
      <Modal
        navigationBarTranslucent
        statusBarTranslucent
        transparent
        animationType="fade"
        visible={visible}
        onRequestClose={handleCloseSheet}
      >
        {/* Backdrop */}
        <Animated.View entering={FadeIn.duration(200)} style={styles.overlay}>
          <Pressable
            accessibilityLabel="Close bottom sheet"
            disabled={isSubmitting}
            style={styles.backdrop}
            onPress={handleCloseSheet}
          />
        </Animated.View>

        {/* Sheet */}
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          enabled={Platform.OS === 'ios'}
          pointerEvents="box-none"
          style={[styles.keyboardView, { paddingTop: topSafeInset + 12 }]}
        >
          <Animated.View
            entering={SlideInDown.springify().damping(20).stiffness(150)}
            style={[
              styles.sheet,
              { maxHeight: maxSheetHeight },
              isLight && { backgroundColor: '#FFFFFF', borderColor: '#E2E6EF' },
            ]}
          >
            {/* Drag Handle & Header Area (Swipe-down to dismiss) */}
            <View {...panResponder.panHandlers} style={styles.dragArea}>
              <View style={styles.handleContainer}>
                <View style={[styles.handle, isLight && { backgroundColor: '#CBD5E1' }]} />
              </View>

              {/* Title */}
              <Text style={[styles.sheetTitle, isLight && { color: '#172033' }]}>
                {isEditMode ? 'Edit Task' : 'Add Task'}
              </Text>
            </View>

            <ScrollView
              contentContainerStyle={styles.scrollContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {/* Task Name Input */}
              <TaskInput
                autoFocus={!isEditMode}
                placeholder="What do you need to do?"
                value={taskName}
                onChangeText={(text) => {
                  setTaskName(text);
                  if (validationError) setValidationError(null);
                }}
              />

              {/* WHEN Chips */}
              <TimeChipGroup selected={timeSlot} onSelect={handleSelectTimeSlot} />

              {/* REMINDER TYPE TOGGLE (Android only) */}
              {Platform.OS === 'android' && (
                <View style={styles.reminderModeContainer}>
                  <Text style={[styles.sectionLabel, isLight && { color: '#536174' }]}>
                    REMINDER TYPE
                  </Text>
                  <View
                    style={[
                      styles.segmentedControl,
                      isLight && { backgroundColor: '#E2E6EF', borderColor: '#CBD5E1' },
                    ]}
                  >
                    <Pressable
                      accessibilityLabel="Notification Reminder Mode"
                      accessibilityRole="tab"
                      accessibilityState={{ selected: reminderMode === 'notification' }}
                      style={[
                        styles.segmentBtn,
                        reminderMode === 'notification' && styles.segmentBtnActive,
                      ]}
                      onPress={handleSelectNotificationMode}
                    >
                      <Text
                        adjustsFontSizeToFit
                        minimumFontScale={0.85}
                        numberOfLines={1}
                        style={[
                          styles.segmentText,
                          reminderMode === 'notification' && styles.segmentTextActive,
                        ]}
                      >
                        {notificationTimeLabel ? `🔔 ${notificationTimeLabel}` : '🔔 Notification'}
                      </Text>
                    </Pressable>
                    <Pressable
                      accessibilityLabel="Phone Alarm Mode"
                      accessibilityRole="tab"
                      accessibilityState={{ selected: reminderMode === 'alarm' }}
                      style={[
                        styles.segmentBtn,
                        reminderMode === 'alarm' && styles.segmentBtnActive,
                      ]}
                      onPress={handleOpenPhoneAlarmPopup}
                    >
                      <Text
                        adjustsFontSizeToFit
                        minimumFontScale={0.85}
                        numberOfLines={1}
                        style={[
                          styles.segmentText,
                          reminderMode === 'alarm' && styles.segmentTextActive,
                        ]}
                      >
                        ⏰ Phone Alarm
                      </Text>
                    </Pressable>
                  </View>

                  {reminderMode === 'alarm' && !isFutureDateTask && (
                    <Pressable
                      accessibilityLabel="Change Phone Alarm Time"
                      accessibilityRole="button"
                      style={[
                        styles.alarmStatusPill,
                        isLight && { backgroundColor: '#F5F3FF', borderColor: '#DDD6FE' },
                      ]}
                      onPress={handleOpenPhoneAlarmPopup}
                    >
                      <Text style={[styles.alarmStatusText, isLight && { color: '#5B21B6' }]}>
                        ⏰ Phone Alarm set for{' '}
                        {formatTaskTimeDisplay(customTime, timeSlot) || 'Scheduled Time'}
                        {alarmIsExact ? '' : ' (Approximate)'} • Tap to edit
                      </Text>
                    </Pressable>
                  )}

                  {reminderMode === 'alarm' && isFutureDateTask && (
                    <View
                      style={[
                        styles.alarmFallbackNotice,
                        isLight && { backgroundColor: '#F5F3FF', borderColor: '#DDD6FE' },
                      ]}
                    >
                      <Text style={[styles.alarmFallbackText, isLight && { color: '#5B21B6' }]}>
                        Phone Alarms can only trigger within 24 hours. A scheduled notification will
                        be used for {formatShortDateLabel(scheduledDate)}.
                      </Text>
                    </View>
                  )}
                </View>
              )}

              {/* REPEAT Chips */}
              <RepeatChipGroup
                scheduledDate={scheduledDate}
                selected={repeatOption}
                onDateChipPress={() => setShowCalendarModal(true)}
                onSelect={handleSelectRepeat}
              />

              {/* NOTES Section */}
              <View style={styles.notesContainer}>
                <Text style={[styles.sectionLabel, isLight && { color: '#536174' }]}>NOTES</Text>
                <TextInput
                  multiline
                  cursorColor={colors.purple[400]}
                  placeholder="Add notes for this task (optional)..."
                  placeholderTextColor={isLight ? '#78869A' : colors.text.muted}
                  selectionColor={colors.purple[400]}
                  style={[
                    styles.notesInput,
                    isLight && {
                      backgroundColor: '#F6F7FB',
                      borderColor: '#E2E6EF',
                      color: '#172033',
                    },
                  ]}
                  value={notes}
                  onChangeText={setNotes}
                />
              </View>

              {/* Estimated XP Preview */}
              <View
                style={[
                  styles.xpPreview,
                  isLight && { backgroundColor: '#F6F7FB', borderColor: '#E2E6EF' },
                ]}
              >
                <Text style={[styles.xpLabel, isLight && { color: '#536174' }]}>ESTIMATED XP</Text>
                <Text style={[styles.xpValue, isLight && { color: '#7138D4' }]}>
                  +{estimatedXp} XP
                </Text>
              </View>
            </ScrollView>

            {/* Sticky Action Footer outside ScrollView */}
            <View
              style={[
                styles.footer,
                isLight && { borderTopColor: '#E2E6EF' },
                { paddingBottom: bottomSafeInset + 8 },
              ]}
            >
              {validationError ? (
                <Text style={styles.validationErrorText}>{validationError}</Text>
              ) : null}
              <View style={styles.actions}>
                <Button
                  disabled={isSubmitting}
                  isLoading={isSubmitting}
                  size="lg"
                  variant="primary"
                  onPress={handleSave}
                >
                  {isEditMode ? 'Save Task' : 'Add Task'}
                </Button>

                {isEditMode && (
                  <Button
                    disabled={isSubmitting}
                    size="md"
                    style={styles.deleteButton}
                    variant="danger"
                    onPress={handleDeletePress}
                  >
                    Delete
                  </Button>
                )}
              </View>
            </View>
          </Animated.View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Custom Time Picker Modal */}
      <CustomTimePickerModal
        initialTime={customTime}
        visible={showTimePicker}
        onCancel={() => setShowTimePicker(false)}
        onConfirm={(canonical) => {
          setTimeSlot('custom');
          setCustomTime(canonical);
          setReminderMode('notification');
          setShowTimePicker(false);
        }}
      />

      {/* Custom Calendar Date Picker Modal */}
      <CalendarModal
        selectedDate={scheduledDate}
        visible={showCalendarModal}
        onCancel={() => setShowCalendarModal(false)}
        onConfirm={(dateKey) => {
          handleSelectDate(dateKey);
          setShowCalendarModal(false);
        }}
      />

      {/* Premium In-App Phone Alarm Modal */}
      <PhoneAlarmModal
        initialHour={extractHourMinuteFromTask(timeSlot, customTime).hour}
        initialMinute={extractHourMinuteFromTask(timeSlot, customTime).minute}
        initialRingtoneTitle={alarmRingtoneTitle}
        initialRingtoneUri={alarmRingtoneUri}
        repeat={repeatOption as TaskRepeat}
        taskId={editTask ? editTask.id : formSessionIdRef.current}
        taskTitle={taskName}
        visible={showPhoneAlarmModal}
        onCancel={() => setShowPhoneAlarmModal(false)}
        onSuccess={({ canonicalTime, exact, ringtoneUri, ringtoneTitle }) => {
          setTimeSlot('custom');
          setCustomTime(canonicalTime);
          setReminderMode('alarm');
          setAlarmIsExact(exact);
          setAlarmRingtoneUri(ringtoneUri);
          setAlarmRingtoneTitle(ringtoneTitle);
          alarmConfirmedRef.current = true;
          draftAlarmScheduledRef.current = true;
          setShowPhoneAlarmModal(false);
        }}
      />

      {/* Delete Confirmation Dialog */}
      <DeleteConfirmDialog
        isDeleting={isSubmitting}
        taskTitle={editTask?.title ?? ''}
        visible={showDeleteConfirm}
        onCancel={handleDeleteCancel}
        onConfirm={handleDeleteConfirm}
      />
    </>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 1,
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(3, 3, 10, 0.94)',
  },
  keyboardView: {
    flex: 1,
    justifyContent: 'flex-end',
    zIndex: 2,
  },
  sheet: {
    backgroundColor: colors.bg.surface,
    borderTopLeftRadius: radius['2xl'],
    borderTopRightRadius: radius['2xl'],
    paddingHorizontal: spacing.screenHorizontal,
    paddingTop: 4,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: 'rgba(139, 60, 247, 0.2)',
  },
  dragArea: {
    paddingBottom: 2,
  },
  handleContainer: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.text.muted,
    opacity: 0.5,
  },
  sheetTitle: {
    fontFamily: fontFamily.exo2.bold,
    fontSize: 20,
    color: colors.text.primary,
    letterSpacing: 0.5,
    marginBottom: 16,
    marginTop: 2,
  },
  scrollContent: {
    paddingBottom: 12,
  },
  // ── XP Preview ──
  xpPreview: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.bg.elevated,
    borderRadius: radius.md,
    paddingHorizontal: spacing.componentMd,
    paddingVertical: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: 'rgba(139, 60, 247, 0.12)',
  },
  xpLabel: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 11,
    color: colors.text.muted,
    letterSpacing: 1.2,
  },
  xpValue: {
    fontFamily: fontFamily.mono.semiBold,
    fontSize: 16,
    color: colors.purple[300],
    letterSpacing: 0.5,
  },
  // ── Notes ──
  notesContainer: {
    marginBottom: 16,
  },
  notesInput: {
    backgroundColor: colors.bg.elevated,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: 'rgba(139, 60, 247, 0.25)',
    paddingHorizontal: spacing.componentMd,
    paddingVertical: 10,
    minHeight: 72,
    textAlignVertical: 'top',
    fontFamily: fontFamily.inter.regular,
    fontSize: 14,
    color: colors.text.primary,
  },
  // ── Actions ──
  footer: {
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(139, 60, 247, 0.24)',
    backgroundColor: 'transparent',
  },
  validationErrorText: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 12,
    color: '#EF4444',
    textAlign: 'center',
    marginBottom: 6,
  },
  actions: {
    gap: 10,
    marginBottom: 6,
  },
  deleteButton: {
    marginTop: 0,
  },
  // ── Reminder Mode Segmented Control ──
  reminderModeContainer: {
    marginBottom: 16,
  },
  sectionLabel: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 11,
    color: colors.text.muted,
    textTransform: 'uppercase',
    letterSpacing: 1.5,
    marginBottom: spacing.componentXs + 2,
  },
  segmentedControl: {
    flexDirection: 'row',
    backgroundColor: colors.bg.elevated,
    borderRadius: radius.pill,
    padding: 3,
    borderWidth: 1,
    borderColor: 'rgba(139, 60, 247, 0.15)',
    marginBottom: 8,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  segmentBtnActive: {
    backgroundColor: colors.bg.overlay,
    borderWidth: 1,
    borderColor: colors.purple[400],
  },
  segmentText: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 13,
    color: colors.text.muted,
  },
  segmentTextActive: {
    fontFamily: fontFamily.inter.semiBold,
    color: colors.purple[200],
  },
  // ── Phone Alarm Summary Pill ──
  alarmStatusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(139, 60, 247, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(139, 60, 247, 0.35)',
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginTop: 4,
  },
  alarmStatusText: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 12,
    color: colors.purple[200],
  },
  alarmFallbackNotice: {
    backgroundColor: 'rgba(139, 60, 247, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(139, 60, 247, 0.25)',
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginTop: 4,
  },
  alarmFallbackText: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 12,
    lineHeight: 16,
    color: colors.purple[200],
  },
});
