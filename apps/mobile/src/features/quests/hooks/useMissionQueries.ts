/**
 * src/features/quests/hooks/useMissionQueries.ts
 *
 * TanStack Query hooks for the user_missions table and user_mission_completions log.
 * Separates active (personal tasks) and completed tasks, and provides
 * mutation hooks for create, update, delete, and complete actions.
 *
 * Implements:
 * - Robust in-flight deduplication & client-side UUID idempotency (Bug 1)
 * - Canonical 24h custom time format (Bug 2)
 * - Recurring daily/weekdays task reset via user_mission_completions (Bug 3)
 */
import { useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as Crypto from 'expo-crypto';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/store/auth.store';
import { useDashboardStore } from '@/store/dashboard.store';
import { RewardOrchestrator } from '@/features/rewards/services/RewardOrchestrator';
import {
  scheduleTaskReminder,
  cancelTaskReminder,
  rescheduleTaskReminder,
} from '@/features/quests/services/taskNotifications';
import { extractHourMinuteFromTask } from '@/features/quests/services/taskAlarmLogic';
import { taskAlarmService } from '@/features/quests/services/taskAlarmService';
import {
  type CustomTask,
  type TaskRepeat,
  type TaskTimeSlot,
  type TaskReminderMode,
  type CreateTaskInput,
  type UpdateTaskInput,
} from '@/types/task.types';
import { getLocalDayKey, isWeekday, isValidDateKey, compareDayKeys } from '@/utils/dateKey';

const TASK_MUTATION_TIMEOUT_MS = 10_000;

async function withAbortTimeout<T>(
  run: (signal: AbortSignal) => Promise<T>,
  timeoutMs: number = TASK_MUTATION_TIMEOUT_MS,
): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeoutPromise = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        controller.abort();
        reject(new Error('Request timed out. Please check your network and try again.'));
      }, timeoutMs);
    });
    return await Promise.race([run(controller.signal), timeoutPromise]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Safely writes async reminder/alarm scheduling fields back to DB metadata ONLY if
 * the row still exists and its reminderSyncId matches (no concurrent edit or delete).
 */
async function syncTaskReminderMetadataIfCurrent(params: {
  userId: string;
  taskId: string;
  reminderSyncId: string;
  metadataPatch: Record<string, any>;
  removeKeys?: string[];
  onStaleCleanup?: () => void;
  invalidate: () => void;
}): Promise<void> {
  const { userId, taskId, reminderSyncId, metadataPatch, removeKeys, onStaleCleanup, invalidate } =
    params;
  const { data: currentRow, error: fetchError } = await (supabase as any)
    .from('user_missions')
    .select('metadata')
    .eq('id', taskId)
    .eq('user_id', userId)
    .maybeSingle();

  if (fetchError || !currentRow) {
    onStaleCleanup?.();
    return;
  }

  const freshMeta = { ...((currentRow.metadata || {}) as Record<string, any>) };
  if (freshMeta.reminderSyncId !== reminderSyncId) {
    onStaleCleanup?.();
    return;
  }

  if (removeKeys) {
    for (const k of removeKeys) {
      delete freshMeta[k];
    }
  }
  const mergedMeta = {
    ...freshMeta,
    ...metadataPatch,
  };

  const { error: updateError } = await (supabase as any)
    .from('user_missions')
    .update({ metadata: mergedMeta })
    .eq('id', taskId)
    .eq('user_id', userId);
  if (updateError) {
    console.warn('[syncTaskReminderMetadataIfCurrent] Metadata writeback warning:', updateError);
    return;
  }
  invalidate();
}

/**
 * Normalizes a user_missions database row (with nested metadata)
 * into a typed, authoritative CustomTask model for UI consumption.
 */
export function normalizeMissionToCustomTask(row: any, isCompletedOverride?: boolean): CustomTask {
  const meta = (row.metadata || {}) as Record<string, any>;
  const notes = (meta.notes || row.description || '')?.trim() || undefined;
  const timeSlot: TaskTimeSlot = meta.timeSlot || 'morning';
  const customTime: string | undefined = meta.customTime || undefined;
  const repeat: TaskRepeat = meta.repeat || 'once';
  const scheduledDate: string | undefined = isValidDateKey(meta.scheduledDate)
    ? meta.scheduledDate
    : undefined;
  const reminderMode: TaskReminderMode = meta.reminderMode || 'notification';
  const xp = row.xp_reward ?? 10;
  const completed =
    isCompletedOverride !== undefined ? isCompletedOverride : Boolean(row.is_completed);
  const completedAt =
    completed === false ? undefined : row.completed_at || meta.completedAt || undefined;

  return {
    id: row.id,
    title: row.title || 'Untitled Task',
    notes,
    timeSlot,
    customTime,
    repeat,
    scheduledDate,
    reminderMode,
    xp,
    completed,
    completedAt,
    createdAt: row.created_at || new Date().toISOString(),
    updatedAt: row.updated_at || new Date().toISOString(),
    metadata: meta,
  };
}

// ── Read Hooks ──────────────────────────────────────────────────────────────

interface PersonalMissionBoardRaw {
  missions: any[];
  completions: any[];
}

const PERSONAL_MISSION_COLUMNS =
  'id, title, description, xp_reward, is_completed, completed_at, created_at, updated_at, metadata';

function getPersonalBoardQueryKey(userId: string | undefined, activeDateKey: string) {
  return userId
    ? (['missions', 'personal-board', userId, activeDateKey] as const)
    : (['missions', 'personal-board', 'no-user', activeDateKey] as const);
}

async function fetchPersonalMissionBoard(
  userId: string,
  queryDayKey: string,
): Promise<PersonalMissionBoardRaw> {
  const [missionsRes, completionsRes] = await Promise.all([
    (supabase as any)
      .from('user_missions')
      .select(PERSONAL_MISSION_COLUMNS)
      .eq('user_id', userId)
      .eq('mission_type', 'personal')
      .order('created_at', { ascending: false }),
    (supabase as any)
      .from('user_mission_completions')
      .select('mission_id, completed_at')
      .eq('user_id', userId)
      .eq('local_date', queryDayKey)
      .order('completed_at', { ascending: false }),
  ]);

  if (missionsRes.error) throw new Error(missionsRes.error.message);
  if (completionsRes.error) throw new Error(completionsRes.error.message);

  return {
    missions: missionsRes.data ?? [],
    completions: completionsRes.data ?? [],
  };
}

function selectActiveTasks(raw: PersonalMissionBoardRaw, queryDayKey: string): CustomTask[] {
  const targetDate = queryDayKey ? new Date(`${queryDayKey}T12:00:00`) : new Date();
  const isTargetWeekday = isWeekday(targetDate);
  const completedIds = new Set(raw.completions.map((c: any) => c.mission_id));

  return raw.missions
    .filter((task: any) => {
      const repeat: TaskRepeat = task.metadata?.repeat || 'once';
      const scheduledDate: string | undefined = task.metadata?.scheduledDate;
      if (repeat === 'weekdays' && !isTargetWeekday) {
        return false;
      }
      if (repeat === 'date') {
        if (isValidDateKey(scheduledDate) && compareDayKeys(scheduledDate, queryDayKey) > 0) {
          return false;
        }
        return !task.is_completed;
      }
      if (repeat === 'once') {
        return !task.is_completed;
      }
      return !completedIds.has(task.id);
    })
    .map((task: any) => normalizeMissionToCustomTask(task, false));
}

function selectUpcomingTasks(raw: PersonalMissionBoardRaw, queryDayKey: string): CustomTask[] {
  return raw.missions
    .filter((task: any) => {
      if (task.is_completed) return false;
      const repeat: TaskRepeat = task.metadata?.repeat || 'once';
      const scheduledDate: string | undefined = task.metadata?.scheduledDate;
      return (
        repeat === 'date' &&
        isValidDateKey(scheduledDate) &&
        compareDayKeys(scheduledDate, queryDayKey) > 0
      );
    })
    .map((task: any) => normalizeMissionToCustomTask(task, false))
    .sort((a: CustomTask, b: CustomTask) =>
      compareDayKeys(a.scheduledDate || '', b.scheduledDate || ''),
    );
}

function selectCompletedTasks(raw: PersonalMissionBoardRaw): CustomTask[] {
  const missionMap = new Map<string, any>(raw.missions.map((m: any) => [m.id, m]));
  const completedList: any[] = [];
  const handledMissionIds = new Set<string>();

  for (const comp of raw.completions) {
    const task = missionMap.get(comp.mission_id);
    if (task) {
      handledMissionIds.add((task as any).id);
      completedList.push({
        ...task,
        is_completed: true,
        completed_at: comp.completed_at,
        updated_at: comp.completed_at,
      });
    }
  }

  for (const m of raw.missions) {
    if (!handledMissionIds.has(m.id) && m.is_completed) {
      const repeat = m.metadata?.repeat || 'once';
      if (repeat === 'once') {
        completedList.push(m);
      }
    }
  }

  return completedList.map((task: any) => normalizeMissionToCustomTask(task, true));
}

/** Fetch all incomplete personal tasks for the current user for today. */
export function useActiveTasks(dateKey?: string) {
  const userId = useAuthStore((s) => s.user?.id);
  const activeDateKey = dateKey || getLocalDayKey();
  const selectActive = useCallback(
    (raw: PersonalMissionBoardRaw) => selectActiveTasks(raw, activeDateKey),
    [activeDateKey],
  );

  return useQuery<PersonalMissionBoardRaw, Error, CustomTask[]>({
    queryKey: getPersonalBoardQueryKey(userId, activeDateKey),
    enabled: !!userId,
    queryFn: () => {
      if (!userId) return Promise.resolve({ missions: [], completions: [] });
      return fetchPersonalMissionBoard(userId, activeDateKey);
    },
    select: selectActive,
  });
}

/** Fetch future-dated personal tasks scheduled after the target local date. */
export function useUpcomingTasks(dateKey?: string) {
  const userId = useAuthStore((s) => s.user?.id);
  const activeDateKey = dateKey || getLocalDayKey();
  const selectUpcoming = useCallback(
    (raw: PersonalMissionBoardRaw) => selectUpcomingTasks(raw, activeDateKey),
    [activeDateKey],
  );

  return useQuery<PersonalMissionBoardRaw, Error, CustomTask[]>({
    queryKey: getPersonalBoardQueryKey(userId, activeDateKey),
    enabled: !!userId,
    queryFn: () => {
      if (!userId) return Promise.resolve({ missions: [], completions: [] });
      return fetchPersonalMissionBoard(userId, activeDateKey);
    },
    select: selectUpcoming,
  });
}

/** Fetch all incomplete compulsory (system) tasks for the current user today. */
export function useCompulsoryTasks() {
  const userId = useAuthStore((s) => s.user?.id);
  return useQuery({
    queryKey: userId ? ['missions', 'compulsory', userId] : ['missions', 'compulsory', 'no-user'],
    enabled: !!userId,
    queryFn: async () => {
      if (!userId) return [];
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);
      const { data, error } = await supabase
        .from('user_missions')
        .select('*')
        .eq('user_id', userId)
        .eq('is_completed', false)
        .eq('mission_type', 'system')
        .gte('created_at', todayStart.toISOString())
        .order('created_at', { ascending: true });
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });
}

/** Fetch all completed personal tasks for the current user (today). */
export function useCompletedTasks(dateKey?: string) {
  const userId = useAuthStore((s) => s.user?.id);
  const activeDateKey = dateKey || getLocalDayKey();

  return useQuery<PersonalMissionBoardRaw, Error, CustomTask[]>({
    queryKey: getPersonalBoardQueryKey(userId, activeDateKey),
    enabled: !!userId,
    queryFn: () => {
      if (!userId) return Promise.resolve({ missions: [], completions: [] });
      return fetchPersonalMissionBoard(userId, activeDateKey);
    },
    select: selectCompletedTasks,
  });
}

// ── Mutation Hooks ──────────────────────────────────────────────────────────

/** Complete a task via the secure complete_task_for_date RPC. Enqueues reward popups. */
export function useCompleteTask() {
  const queryClient = useQueryClient();
  const userId = useAuthStore((s) => s.user?.id);

  return useMutation({
    mutationFn: async ({ taskId }: { taskId: string }) => {
      if (!userId) throw new Error('Not authenticated');
      const mutationDayKey = getLocalDayKey();
      return await withAbortTimeout(async (signal) => {
        const { data, error } = await (supabase as any)
          .rpc('complete_task_for_date', {
            p_task_id: taskId,
            p_local_date: mutationDayKey,
          })
          .abortSignal(signal);
        if (error) throw new Error(error.message);
        return data;
      });
    },
    onMutate: async ({ taskId }: { taskId: string }) => {
      if (!userId) return;
      const mutationDayKey = getLocalDayKey();
      const boardKey = getPersonalBoardQueryKey(userId, mutationDayKey);
      await queryClient.cancelQueries({ queryKey: ['missions'] });
      const previousBoard = queryClient.getQueryData<PersonalMissionBoardRaw>(boardKey);
      const rawTask = previousBoard?.missions.find((m) => m.id === taskId);
      const completedTask = rawTask ? normalizeMissionToCustomTask(rawTask, false) : undefined;
      const nowIso = new Date().toISOString();

      if (previousBoard) {
        queryClient.setQueryData<PersonalMissionBoardRaw>(boardKey, (old) => {
          if (!old) return old;
          const nextMissions = old.missions.map((m) =>
            m.id === taskId
              ? { ...m, is_completed: true, completed_at: nowIso, updated_at: nowIso }
              : m,
          );
          const hasCompletion = old.completions.some((c) => c.mission_id === taskId);
          const nextCompletions = hasCompletion
            ? old.completions
            : [{ mission_id: taskId, completed_at: nowIso }, ...old.completions];
          return {
            missions: nextMissions,
            completions: nextCompletions,
          };
        });
      }

      return { previousBoard, mutationDayKey, completedTask };
    },
    onError: (_err, _variables, context) => {
      if (!userId || !context) return;
      const rollbackDayKey = context.mutationDayKey || getLocalDayKey();
      if (context.previousBoard) {
        queryClient.setQueryData(
          getPersonalBoardQueryKey(userId, rollbackDayKey),
          context.previousBoard,
        );
      }
    },
    onSuccess: async (data, variables, context) => {
      if (userId) {
        await RewardOrchestrator.processMissionClaim(userId, data);
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ['missions'] }),
          queryClient.invalidateQueries({ queryKey: ['progress'] }),
          queryClient.invalidateQueries({ queryKey: ['profile'] }),
          useDashboardStore.getState().refresh(true),
        ]);

        // Cancel one-time / date-task reminders & alarms once completed
        const completedTask = context?.completedTask;
        const completedRepeat = completedTask?.repeat || 'once';
        if (completedTask && (completedRepeat === 'once' || completedRepeat === 'date')) {
          const notifId = completedTask.metadata?.notificationId;
          if (notifId) {
            void cancelTaskReminder(notifId);
          }
          void taskAlarmService.cancelTaskAlarm(variables.taskId);
        }
      }
    },
  });
}

// ── In-Flight Task Deduplication Guards (Repository Layer) ────────────────────
const inFlightCreateKeys = new Set<string>();
const inFlightUpdateKeys = new Set<string>();

/**
 * Create a new personal task.
 * Accepts either a plain title string or a full CreateTaskInput object.
 * Performs database write FIRST using client-side UUID idempotency.
 * Schedules non-blocking notification reminder in background upon database success.
 */
export function useCreateTask() {
  const queryClient = useQueryClient();
  const userId = useAuthStore((s) => s.user?.id);

  return useMutation({
    mutationFn: async (
      input:
        | string
        | CreateTaskInput
        | {
            id?: string;
            title: string;
            timeSlot?: TaskTimeSlot | undefined;
            customTime?: string | undefined;
            repeat?: TaskRepeat | undefined;
            reminderMode?: TaskReminderMode | undefined;
            xp_reward?: number | undefined;
            [key: string]: any;
          },
    ) => {
      if (!userId) throw new Error('Not authenticated');
      const isString = typeof input === 'string';
      const taskId = !isString && input.id ? input.id : Crypto.randomUUID();
      const title = isString ? input.trim() : input.title.trim();
      const notes = !isString && input.notes ? input.notes.trim() : undefined;
      const timeSlot: TaskTimeSlot = !isString && input.timeSlot ? input.timeSlot : 'morning';
      const customTime =
        !isString && timeSlot === 'custom' && input.customTime ? input.customTime : undefined;
      const repeat: TaskRepeat = !isString && input.repeat ? input.repeat : 'once';
      const rawScheduledDate = !isString ? input.scheduledDate : undefined;
      const scheduledDate =
        repeat === 'date' && isValidDateKey(rawScheduledDate) ? rawScheduledDate : undefined;
      const isFutureDateTask =
        repeat === 'date' &&
        isValidDateKey(scheduledDate) &&
        compareDayKeys(scheduledDate, getLocalDayKey()) > 0;
      const requestedReminderMode: TaskReminderMode =
        !isString && input.reminderMode ? input.reminderMode : 'notification';
      // Android ACTION_SET_ALARM cannot schedule a future calendar date; fall back to local notification cleanly
      const effectiveReminderMode: TaskReminderMode = isFutureDateTask
        ? 'notification'
        : requestedReminderMode;
      const allowInexactAlarmFallback =
        !isString && Boolean((input as CreateTaskInput).allowInexactAlarmFallback);
      const alarmRingtoneUri =
        !isString && (input as CreateTaskInput).alarmRingtoneUri
          ? (input as CreateTaskInput).alarmRingtoneUri!.trim() || null
          : null;
      const alarmRingtoneTitle =
        alarmRingtoneUri && !isString && (input as CreateTaskInput).alarmRingtoneTitle
          ? (input as CreateTaskInput).alarmRingtoneTitle!.trim() || null
          : null;
      const xp_reward = 10;

      // In-flight deduplication key using task ID or compound key to prevent duplicate rapid submissions
      const dedupKey =
        !isString && input.id
          ? input.id
          : `${userId}_${title.toLowerCase()}_${timeSlot}_${customTime || ''}_${repeat}_${scheduledDate || ''}`;

      if (inFlightCreateKeys.has(dedupKey)) {
        console.warn(
          '[useCreateTask] Dropping duplicate in-flight creation request for:',
          dedupKey,
        );
        throw new Error('Task creation is already in progress. Please wait.');
      }
      inFlightCreateKeys.add(dedupKey);

      try {
        const reminderSyncId = Crypto.randomUUID();
        const metadata: Record<string, any> = {
          timeSlot,
          customTime,
          repeat,
          reminderMode: effectiveReminderMode,
          reminderSyncId,
          ...(scheduledDate ? { scheduledDate } : {}),
          ...(notes ? { notes } : {}),
          ...(effectiveReminderMode === 'alarm' && alarmRingtoneUri
            ? { alarmRingtoneUri, alarmRingtoneTitle }
            : {}),
        };

        // 1. Authoritative Database Insert FIRST with client-side UUID + bounded abort timeout
        const data = await withAbortTimeout(async (signal) => {
          const { data: insertedRow, error } = await (supabase as any)
            .from('user_missions')
            .insert({
              id: taskId,
              user_id: userId,
              mission_type: 'personal',
              title,
              description: notes || null,
              category: 'GENERAL',
              difficulty: 'NORMAL',
              xp_reward,
              coin_reward: 0,
              required_count: 1,
              current_progress: 0,
              is_completed: false,
              expires_at:
                repeat === 'once'
                  ? new Date(Date.now() + 86400000).toISOString()
                  : new Date('2099-12-31T23:59:59.999Z').toISOString(),
              rarity: 'COMMON',
              metadata,
            })
            .abortSignal(signal)
            .select()
            .single();

          if (error) {
            if (error.code === '23505') {
              const { data: existing } = await (supabase as any)
                .from('user_missions')
                .select('*')
                .eq('id', taskId)
                .eq('user_id', userId)
                .abortSignal(signal)
                .single();
              if (existing) return existing;
            }
            throw new Error(error.message);
          }

          return insertedRow;
        });

        // 2. Schedule local reminder or native alarm asynchronously in background (non-blocking)
        if (effectiveReminderMode === 'alarm') {
          const { hour, minute } = extractHourMinuteFromTask(timeSlot, customTime);
          taskAlarmService
            .scheduleTaskAlarm({
              taskId,
              title,
              hour,
              minute,
              repeat,
              allowInexactFallback: allowInexactAlarmFallback,
              ringtoneUri: alarmRingtoneUri,
              ringtoneTitle: alarmRingtoneTitle,
            })
            .then(async (alarmRes) => {
              if (!alarmRes.scheduled) return;
              await syncTaskReminderMetadataIfCurrent({
                userId,
                taskId,
                reminderSyncId,
                metadataPatch: {
                  alarmExact: alarmRes.exact,
                  alarmNextTriggerAtMs: alarmRes.nextTriggerAtMs,
                },
                onStaleCleanup: () => {
                  void taskAlarmService.cancelTaskAlarm(taskId);
                },
                invalidate: () => queryClient.invalidateQueries({ queryKey: ['missions'] }),
              });
            })
            .catch((alarmErr) => {
              console.warn('[useCreateTask] Non-blocking alarm sync warning:', alarmErr);
            });
        } else {
          if (isFutureDateTask && requestedReminderMode === 'alarm') {
            void taskAlarmService.cancelTaskAlarm(taskId);
          }
          scheduleTaskReminder({
            title,
            timeSlot,
            customTime,
            repeat,
            scheduledDate,
          })
            .then(async (notifId) => {
              if (!notifId) return;
              await syncTaskReminderMetadataIfCurrent({
                userId,
                taskId,
                reminderSyncId,
                metadataPatch: { notificationId: notifId },
                onStaleCleanup: () => {
                  void cancelTaskReminder(notifId);
                },
                invalidate: () => queryClient.invalidateQueries({ queryKey: ['missions'] }),
              });
            })
            .catch((notifErr) => {
              console.warn('[useCreateTask] Non-blocking reminder schedule warning:', notifErr);
            });
        }

        return data;
      } finally {
        inFlightCreateKeys.delete(dedupKey);
      }
    },
    onSuccess: (newTask) => {
      if (userId && newTask) {
        const activeKey = getLocalDayKey();
        queryClient.setQueryData<PersonalMissionBoardRaw>(
          getPersonalBoardQueryKey(userId, activeKey),
          (old) => {
            const missions = Array.isArray(old?.missions) ? old.missions : [];
            if (missions.some((item: any) => item.id === newTask.id)) return old;
            return {
              missions: [newTask, ...missions],
              completions: old?.completions ?? [],
            };
          },
        );
      }
      queryClient.invalidateQueries({ queryKey: ['missions'] });
    },
  });
}

/**
 * Update an existing personal task.
 * Updates database row FIRST, followed by non-blocking notification rescheduling.
 */
export function useUpdateTask() {
  const queryClient = useQueryClient();
  const userId = useAuthStore((s) => s.user?.id);
  return useMutation({
    mutationFn: async (args: {
      taskId: string;
      payload?: UpdateTaskInput;
      updates?: UpdateTaskInput;
    }) => {
      if (!userId) throw new Error('Not authenticated');
      if (inFlightUpdateKeys.has(args.taskId)) {
        console.warn('[useUpdateTask] Dropping duplicate in-flight update for task:', args.taskId);
        throw new Error('Task update is already in progress. Please wait.');
      }
      inFlightUpdateKeys.add(args.taskId);

      try {
        const updates = args.payload ?? args.updates ?? {};

        // Fetch current task row to get existing metadata and old notificationId
        const existing = await withAbortTimeout(async (signal) => {
          const { data: row, error: fetchErr } = await (supabase as any)
            .from('user_missions')
            .select('id, title, description, xp_reward, metadata')
            .eq('id', args.taskId)
            .eq('user_id', userId)
            .abortSignal(signal)
            .single();
          if (fetchErr) throw new Error(fetchErr.message);
          return row;
        });

        const oldMeta = (existing?.metadata as Record<string, any>) || {};
        const oldNotificationId = oldMeta.notificationId as string | undefined;

        const newTitle =
          updates.title !== undefined ? updates.title.trim() : (existing?.title ?? '');
        const newNotes =
          updates.notes !== undefined
            ? updates.notes
              ? updates.notes.trim()
              : null
            : (existing?.description ?? oldMeta.notes ?? null);
        const newTimeSlot =
          updates.timeSlot !== undefined ? updates.timeSlot : (oldMeta.timeSlot ?? 'morning');
        const rawCustomTime =
          updates.customTime !== undefined ? updates.customTime : oldMeta.customTime;
        const newCustomTime = newTimeSlot === 'custom' && rawCustomTime ? rawCustomTime : undefined;
        const newRepeat: TaskRepeat =
          updates.repeat !== undefined ? updates.repeat : (oldMeta.repeat ?? 'once');
        const rawScheduledDate =
          updates.scheduledDate !== undefined ? updates.scheduledDate : oldMeta.scheduledDate;
        const newScheduledDate =
          newRepeat === 'date' && isValidDateKey(rawScheduledDate) ? rawScheduledDate : undefined;
        const isFutureDateTask =
          newRepeat === 'date' &&
          isValidDateKey(newScheduledDate) &&
          compareDayKeys(newScheduledDate, getLocalDayKey()) > 0;
        const requestedReminderMode: TaskReminderMode =
          updates.reminderMode !== undefined
            ? updates.reminderMode
            : (oldMeta.reminderMode ?? 'notification');
        const newReminderMode: TaskReminderMode = isFutureDateTask
          ? 'notification'
          : requestedReminderMode;
        const newXp =
          typeof updates.xp_reward === 'number' && updates.xp_reward > 0
            ? updates.xp_reward
            : (existing?.xp_reward ?? 10);

        const reminderSyncId = Crypto.randomUUID();
        const updatedMetadata: Record<string, any> = {
          ...oldMeta,
          timeSlot: newTimeSlot,
          customTime: newCustomTime,
          repeat: newRepeat,
          reminderMode: newReminderMode,
          reminderSyncId,
        };
        if (!newCustomTime) {
          delete updatedMetadata.customTime;
        }

        if (newScheduledDate) {
          updatedMetadata.scheduledDate = newScheduledDate;
        } else {
          delete updatedMetadata.scheduledDate;
        }

        if (newNotes) {
          updatedMetadata.notes = newNotes;
        } else {
          delete updatedMetadata.notes;
        }

        // Remove mode-incompatible keys BEFORE writing patch to DB so cancelled reminders don't stay stale
        if (newReminderMode === 'alarm') {
          delete updatedMetadata.notificationId;
          if (updates.alarmRingtoneUri !== undefined) {
            const cleanUri = updates.alarmRingtoneUri?.trim() || null;
            if (cleanUri) {
              updatedMetadata.alarmRingtoneUri = cleanUri;
              updatedMetadata.alarmRingtoneTitle = updates.alarmRingtoneTitle?.trim() || null;
            } else {
              delete updatedMetadata.alarmRingtoneUri;
              delete updatedMetadata.alarmRingtoneTitle;
            }
          }
        } else {
          delete updatedMetadata.alarmExact;
          delete updatedMetadata.alarmNextTriggerAtMs;
          delete updatedMetadata.alarmRingtoneUri;
          delete updatedMetadata.alarmRingtoneTitle;
        }

        const patch: Record<string, any> = {
          title: newTitle,
          description: newNotes,
          xp_reward: newXp,
          metadata: updatedMetadata,
          ...(updates.repeat !== undefined
            ? {
                expires_at:
                  newRepeat === 'once'
                    ? new Date(Date.now() + 86400000).toISOString()
                    : new Date('2099-12-31T23:59:59.999Z').toISOString(),
              }
            : {}),
        };

        // 1. Authoritative DB update FIRST with bounded abort timeout
        const data = await withAbortTimeout(async (signal) => {
          const { data: updatedRow, error } = await (supabase as any)
            .from('user_missions')
            .update(patch)
            .eq('id', args.taskId)
            .eq('user_id', userId)
            .abortSignal(signal)
            .select()
            .single();
          if (error) throw new Error(error.message);
          return updatedRow;
        });

        // 2. Non-blocking notification & native alarm rescheduling in background
        if (newReminderMode === 'alarm') {
          if (oldNotificationId) {
            cancelTaskReminder(oldNotificationId).catch((notifErr) => {
              console.warn('[useUpdateTask] Non-blocking reminder cancel warning:', notifErr);
            });
          }

          const { hour, minute } = extractHourMinuteFromTask(newTimeSlot, newCustomTime);
          const nextAllowInexact =
            updates.allowInexactAlarmFallback !== undefined
              ? Boolean(updates.allowInexactAlarmFallback)
              : oldMeta.alarmExact === false;
          taskAlarmService
            .scheduleTaskAlarm({
              taskId: args.taskId,
              title: newTitle,
              hour,
              minute,
              repeat: newRepeat,
              allowInexactFallback: nextAllowInexact,
              ringtoneUri: (updatedMetadata.alarmRingtoneUri as string | undefined) ?? null,
              ringtoneTitle: (updatedMetadata.alarmRingtoneTitle as string | undefined) ?? null,
            })
            .then(async (alarmRes) => {
              if (!alarmRes.scheduled) return;
              await syncTaskReminderMetadataIfCurrent({
                userId,
                taskId: args.taskId,
                reminderSyncId,
                metadataPatch: {
                  alarmExact: alarmRes.exact,
                  alarmNextTriggerAtMs: alarmRes.nextTriggerAtMs,
                },
                onStaleCleanup: () => {
                  void taskAlarmService.cancelTaskAlarm(args.taskId);
                },
                invalidate: () => queryClient.invalidateQueries({ queryKey: ['missions'] }),
              });
            })
            .catch((alarmErr) => {
              console.warn('[useUpdateTask] Non-blocking alarm reschedule warning:', alarmErr);
            });
        } else {
          // Cancel any previously scheduled native Android alarm if switched to Notification mode
          void taskAlarmService.cancelTaskAlarm(args.taskId);

          rescheduleTaskReminder(
            {
              title: newTitle,
              timeSlot: newTimeSlot,
              customTime: newCustomTime,
              repeat: newRepeat,
              scheduledDate: newScheduledDate,
            },
            oldNotificationId,
          )
            .then(async (newNotificationId) => {
              if (newNotificationId && newNotificationId !== oldNotificationId) {
                await syncTaskReminderMetadataIfCurrent({
                  userId,
                  taskId: args.taskId,
                  reminderSyncId,
                  metadataPatch: { notificationId: newNotificationId },
                  onStaleCleanup: () => {
                    void cancelTaskReminder(newNotificationId);
                  },
                  invalidate: () => queryClient.invalidateQueries({ queryKey: ['missions'] }),
                });
              } else if (!newNotificationId && oldNotificationId) {
                await syncTaskReminderMetadataIfCurrent({
                  userId,
                  taskId: args.taskId,
                  reminderSyncId,
                  metadataPatch: {},
                  removeKeys: ['notificationId'],
                  invalidate: () => queryClient.invalidateQueries({ queryKey: ['missions'] }),
                });
              }
            })
            .catch((notifErr) => {
              console.warn('[useUpdateTask] Non-blocking reminder reschedule warning:', notifErr);
            });
        }

        return data;
      } finally {
        inFlightUpdateKeys.delete(args.taskId);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['missions'] });
    },
  });
}

/**
 * Delete a personal task.
 * Deletes database row FIRST, then cancels local notification non-blockingly.
 */
export function useDeleteTask() {
  const queryClient = useQueryClient();
  const userId = useAuthStore((s) => s.user?.id);
  return useMutation({
    mutationFn: async (args: string | { taskId: string }) => {
      if (!userId) throw new Error('Not authenticated');
      const taskId = typeof args === 'string' ? args : args.taskId;

      // 1. Delete from database and return metadata in a single round-trip
      const deletedRow = await withAbortTimeout(async (signal) => {
        const { data, error } = await (supabase as any)
          .from('user_missions')
          .delete()
          .eq('id', taskId)
          .eq('user_id', userId)
          .eq('mission_type', 'personal')
          .abortSignal(signal)
          .select('metadata')
          .maybeSingle();

        if (error) throw new Error(error.message);
        return data;
      });

      const meta = deletedRow?.metadata as Record<string, any> | undefined;
      const notificationId = meta?.notificationId;

      // 2. Non-blocking local reminder & native phone alarm cancellation (always clean up leftover notificationId)
      if (notificationId) {
        cancelTaskReminder(notificationId).catch((notifErr) => {
          console.warn('[useDeleteTask] Non-blocking reminder cancel warning:', notifErr);
        });
      }
      void taskAlarmService.cancelTaskAlarm(taskId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['missions'] });
    },
  });
}
