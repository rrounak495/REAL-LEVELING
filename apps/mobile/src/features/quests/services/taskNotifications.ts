import * as Notifications from 'expo-notifications';
import { resolveTaskReminderDate } from '../utils/resolveTaskReminderDate';
import { type TaskRepeat, type TaskTimeSlot } from '@/types/task.types';
import {
  ensureNotificationChannel,
  buildNotificationContent,
  DEFAULT_NOTIFICATION_CHANNEL_ID,
} from '@/services/notificationConfig';

export interface ScheduleTaskInput {
  title: string;
  timeSlot?: TaskTimeSlot | string | undefined;
  customTime?: string | undefined;
  repeat?: TaskRepeat | string | undefined;
  scheduledDate?: string | undefined;
  metadata?: Record<string, any> | undefined;
}

/**
 * Schedules compulsory local notification reminders for a task.
 * Returns the notification ID (or pipe-separated IDs for weekdays), or null if permission was denied.
 */
export async function scheduleTaskReminder(task: ScheduleTaskInput): Promise<string | null> {
  try {
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') {
      const requestResult = await Notifications.requestPermissionsAsync();
      status = requestResult.status;
    }

    if (status !== 'granted') {
      console.warn('[taskNotifications] Notification permission not granted, skipping schedule.');
      return null;
    }

    await ensureNotificationChannel();

    const timeSlot = task.timeSlot ?? task.metadata?.timeSlot ?? 'morning';
    const customTime = task.customTime ?? task.metadata?.customTime;
    const repeat = task.repeat ?? task.metadata?.repeat ?? 'once';
    const scheduledDate = task.scheduledDate ?? task.metadata?.scheduledDate;

    const resolved = resolveTaskReminderDate({
      timeSlot,
      customTime,
      repeat,
      scheduledDate,
    });

    const notificationData = task.metadata ? { ...task.metadata } : undefined;
    const content = buildNotificationContent(
      task.title,
      `Time for: ${task.title}`,
      notificationData,
    );

    if (repeat === 'daily') {
      const notifId = await Notifications.scheduleNotificationAsync({
        content,
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour: resolved.hour,
          minute: resolved.minute,
          channelId: DEFAULT_NOTIFICATION_CHANNEL_ID,
        },
      });
      return notifId;
    }

    if (repeat === 'weekdays') {
      // Mon (2) to Fri (6) in expo-notifications (1 = Sunday, 7 = Saturday)
      const ids: string[] = [];
      for (const weekday of [2, 3, 4, 5, 6]) {
        const id = await Notifications.scheduleNotificationAsync({
          content,
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
            weekday,
            hour: resolved.hour,
            minute: resolved.minute,
            channelId: DEFAULT_NOTIFICATION_CHANNEL_ID,
          },
        });
        ids.push(id);
      }
      return ids.join('|');
    }

    // Default: 'once'
    const notifId = await Notifications.scheduleNotificationAsync({
      content,
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: resolved.date,
        channelId: DEFAULT_NOTIFICATION_CHANNEL_ID,
      },
    });
    return notifId;
  } catch (error) {
    console.error('[taskNotifications] Error scheduling task reminder:', error);
    return null;
  }
}

/**
 * Cancels a scheduled task reminder notification by ID(s).
 */
export async function cancelTaskReminder(notificationId?: string | null): Promise<void> {
  if (!notificationId) return;
  try {
    const ids = notificationId
      .split('|')
      .map((s) => s.trim())
      .filter(Boolean);
    await Promise.allSettled(ids.map((id) => Notifications.cancelScheduledNotificationAsync(id)));
  } catch (error) {
    console.error('[taskNotifications] Error canceling task reminder:', error);
  }
}

/**
 * Reschedules a task reminder notification (cancels previous, schedules new).
 */
export async function rescheduleTaskReminder(
  task: ScheduleTaskInput,
  oldNotificationId?: string | null,
): Promise<string | null> {
  if (oldNotificationId) {
    await cancelTaskReminder(oldNotificationId);
  }
  return await scheduleTaskReminder(task);
}
