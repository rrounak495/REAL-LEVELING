import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

export const DEFAULT_NOTIFICATION_CHANNEL_ID = 'default';
export const DEFAULT_NOTIFICATION_CHANNEL_NAME = 'Task Reminders';
export const DEFAULT_NOTIFICATION_CHANNEL_DESCRIPTION =
  'Reminders and alerts for daily quests and tasks';
export const DEFAULT_NOTIFICATION_COLOR = '#2563EB';

/**
 * Global foreground notification behavior handler configuration.
 */
export function configureNotificationHandler(): void {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

/**
 * Creates or updates the primary Android notification channel.
 * Configured with MAX importance, vibration, and brand accent lighting.
 */
export async function ensureNotificationChannel(): Promise<void> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(DEFAULT_NOTIFICATION_CHANNEL_ID, {
      name: DEFAULT_NOTIFICATION_CHANNEL_NAME,
      description: DEFAULT_NOTIFICATION_CHANNEL_DESCRIPTION,
      importance: Notifications.AndroidImportance.MAX,
      sound: 'default',
      vibrationPattern: [0, 250, 250, 250],
      lightColor: DEFAULT_NOTIFICATION_COLOR,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      bypassDnd: false,
      showBadge: true,
      enableLights: true,
      enableVibrate: true,
    });
  }
}

/**
 * Builds standard notification content with brand color and sound enabled.
 */
export function buildNotificationContent(
  title: string,
  body: string,
  data?: Record<string, unknown>,
): Notifications.NotificationContentInput {
  const content: Notifications.NotificationContentInput = {
    title,
    body,
    sound: true,
    color: DEFAULT_NOTIFICATION_COLOR,
  };
  if (data !== undefined) {
    content.data = data;
  }
  return content;
}
