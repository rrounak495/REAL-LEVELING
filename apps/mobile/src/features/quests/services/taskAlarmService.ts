import { NativeModules, Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { type TaskRepeat } from '@/types/task.types';
import { normalizeRingtoneSelection, validateAlarmTime } from './taskAlarmLogic';

export interface RingtonePickerResult {
  cancelled: boolean;
  uri: string | null;
  title: string | null;
  isDefault: boolean;
  unavailable?: boolean;
  error?: string;
}

interface TaskAlarmSchedulerNativeModule {
  is24HourFormat(): Promise<boolean>;
  getAlarmPermissionStatus(): Promise<{
    exactAlarmGranted: boolean;
    notificationsGranted: boolean;
    sdkInt: number;
  }>;
  openExactAlarmSettings(): Promise<boolean>;
  openRingtonePicker?(currentUri: string | null): Promise<{
    cancelled: boolean;
    uri: string | null;
    title: string | null;
    isDefault: boolean;
  }>;
  getRingtoneTitle?(uriString: string | null): Promise<{
    valid: boolean;
    title: string | null;
  }>;
  getSavedAlarmRingtone?(taskId: string): Promise<{
    uri: string | null;
    title: string | null;
  }>;
  scheduleTaskAlarm(
    taskId: string,
    title: string,
    hour: number,
    minute: number,
    repeat: string,
    allowInexactFallback: boolean,
    ringtoneUri: string | null,
    ringtoneTitle: string | null,
  ): Promise<{
    scheduled: boolean;
    exact: boolean;
    nextTriggerAtMs: number;
    reason: string | null;
  }>;
  cancelTaskAlarm(taskId: string): Promise<boolean>;
}

export interface SchedulePhoneAlarmInput {
  taskId: string;
  title: string;
  hour: number;
  minute: number;
  repeat: TaskRepeat;
  allowInexactFallback?: boolean | undefined;
  ringtoneUri?: string | null | undefined;
  ringtoneTitle?: string | null | undefined;
}

export interface SchedulePhoneAlarmResult {
  scheduled: boolean;
  exact: boolean;
  nextTriggerAtMs: number;
  reason: string | null;
}

function getNativeAlarmModule(): TaskAlarmSchedulerNativeModule | null {
  if (Platform.OS !== 'android') return null;
  return (NativeModules.TaskAlarmScheduler as TaskAlarmSchedulerNativeModule | undefined) ?? null;
}

let cached24HourFormat: boolean | null = null;

export const taskAlarmService = {
  getCached24HourFormat(): boolean | null {
    return cached24HourFormat;
  },

  async isDevice24HourFormat(): Promise<boolean> {
    const mod = getNativeAlarmModule();
    if (mod) {
      try {
        const res = await mod.is24HourFormat();
        cached24HourFormat = res;
        return res;
      } catch {
        // Fallback to JS locale check below
      }
    }
    try {
      const resolved = Intl.DateTimeFormat().resolvedOptions();
      const res = resolved.hourCycle === 'h23' || resolved.hourCycle === 'h24';
      cached24HourFormat = res;
      return res;
    } catch {
      return false;
    }
  },

  async ensureAlarmPermissions(): Promise<{
    notificationsGranted: boolean;
    exactAlarmGranted: boolean;
    sdkInt: number;
  }> {
    if (Platform.OS !== 'android') {
      return { notificationsGranted: false, exactAlarmGranted: false, sdkInt: 0 };
    }

    let notifStatus = await Notifications.getPermissionsAsync();
    if (notifStatus.status !== 'granted') {
      notifStatus = await Notifications.requestPermissionsAsync();
    }

    const mod = getNativeAlarmModule();
    if (!mod) {
      return {
        notificationsGranted: notifStatus.status === 'granted',
        exactAlarmGranted: false,
        sdkInt: Number(Platform.Version) || 0,
      };
    }

    const nativeStatus = await mod.getAlarmPermissionStatus();
    return {
      notificationsGranted: notifStatus.status === 'granted' || nativeStatus.notificationsGranted,
      exactAlarmGranted: nativeStatus.exactAlarmGranted,
      sdkInt: nativeStatus.sdkInt,
    };
  },

  async openExactAlarmSettings(): Promise<boolean> {
    const mod = getNativeAlarmModule();
    if (!mod) return false;
    try {
      return await mod.openExactAlarmSettings();
    } catch {
      return false;
    }
  },

  async openRingtonePicker(currentUri?: string | null): Promise<RingtonePickerResult> {
    const mod = getNativeAlarmModule();
    if (!mod || typeof mod.openRingtonePicker !== 'function') {
      return {
        cancelled: false,
        uri: null,
        title: null,
        isDefault: false,
        unavailable: true,
        error: 'System ringtone picker is only available on Android devices.',
      };
    }

    try {
      const res = await mod.openRingtonePicker(currentUri ?? null);
      if (res.cancelled) {
        return { cancelled: true, uri: null, title: null, isDefault: false };
      }
      if (res.isDefault || !res.uri) {
        return { cancelled: false, uri: null, title: null, isDefault: true };
      }
      const normalized = normalizeRingtoneSelection(res.uri, res.title);
      return {
        cancelled: false,
        uri: normalized.ringtoneUri,
        title: normalized.ringtoneTitle,
        isDefault: false,
      };
    } catch (e: unknown) {
      return {
        cancelled: false,
        uri: null,
        title: null,
        isDefault: false,
        unavailable: true,
        error: e instanceof Error ? e.message : 'Unable to open Android ringtone picker.',
      };
    }
  },

  async validateRingtoneUri(
    uriString?: string | null,
  ): Promise<{ valid: boolean; title: string | null }> {
    if (!uriString?.trim()) {
      return { valid: true, title: null };
    }
    const mod = getNativeAlarmModule();
    if (!mod || typeof mod.getRingtoneTitle !== 'function') {
      return { valid: true, title: null };
    }
    try {
      return await mod.getRingtoneTitle(uriString.trim());
    } catch {
      return { valid: false, title: null };
    }
  },

  async getSavedAlarmRingtone(
    taskId?: string | null,
  ): Promise<{ uri: string | null; title: string | null }> {
    if (!taskId) return { uri: null, title: null };
    const mod = getNativeAlarmModule();
    if (!mod || typeof mod.getSavedAlarmRingtone !== 'function') {
      return { uri: null, title: null };
    }
    try {
      return await mod.getSavedAlarmRingtone(taskId);
    } catch {
      return { uri: null, title: null };
    }
  },

  async scheduleTaskAlarm(input: SchedulePhoneAlarmInput): Promise<SchedulePhoneAlarmResult> {
    const validation = validateAlarmTime(input.hour, input.minute);
    if (!validation.valid) {
      return {
        scheduled: false,
        exact: false,
        nextTriggerAtMs: 0,
        reason: validation.reason ?? 'INVALID_TIME',
      };
    }

    const mod = getNativeAlarmModule();
    if (!mod) {
      return {
        scheduled: false,
        exact: false,
        nextTriggerAtMs: 0,
        reason: 'NATIVE_ALARM_MODULE_UNAVAILABLE',
      };
    }

    const perms = await this.ensureAlarmPermissions();
    if (!perms.notificationsGranted) {
      return {
        scheduled: false,
        exact: false,
        nextTriggerAtMs: 0,
        reason: 'NOTIFICATION_PERMISSION_DENIED',
      };
    }

    const normalizedRingtone = normalizeRingtoneSelection(input.ringtoneUri, input.ringtoneTitle);

    return mod.scheduleTaskAlarm(
      input.taskId,
      input.title.trim() || 'Real Leveling Task',
      validation.hour,
      validation.minute,
      input.repeat,
      Boolean(input.allowInexactFallback),
      normalizedRingtone.ringtoneUri,
      normalizedRingtone.ringtoneTitle,
    );
  },

  async cancelTaskAlarm(taskId?: string | null): Promise<boolean> {
    if (!taskId) return false;
    const mod = getNativeAlarmModule();
    if (!mod) return false;
    try {
      return await mod.cancelTaskAlarm(taskId);
    } catch {
      return false;
    }
  },
};
