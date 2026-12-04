import { useState, useEffect, useRef } from 'react';
import * as Notifications from 'expo-notifications';
import { Platform, AppState, type AppStateStatus } from 'react-native';
import { supabase } from '@/lib/supabase';
import { ensureNotificationChannel } from '@/services/notificationConfig';

export function usePushNotifications() {
  const [permissionStatus, setPermissionStatus] = useState<Notifications.PermissionStatus | null>(
    null,
  );
  const lastSyncedKeyRef = useRef<string | null>(null);

  const syncPushToken = async () => {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session?.user) {
        lastSyncedKeyRef.current = null;
        return;
      }

      const projectId = '61eaf520-0488-43f2-a0cd-074d5645fb05'; // EAS Project ID
      const tokenData = await Notifications.getExpoPushTokenAsync({
        projectId: process.env.EXPO_PUBLIC_EAS_PROJECT_ID || projectId,
      });
      const token = tokenData.data;
      const syncKey = `${session.user.id}:${token}`;
      if (lastSyncedKeyRef.current === syncKey) {
        return;
      }

      // Sync to Supabase using edge function
      const { error: invokeError } = await supabase.functions.invoke('register-push-token', {
        body: { token, platform: Platform.OS },
      });
      if (invokeError) {
        console.error(
          '[usePushNotifications] Edge function error registering push token:',
          invokeError,
        );
      } else {
        lastSyncedKeyRef.current = syncKey;
      }
    } catch (error) {
      console.error('[usePushNotifications] Failed to get push token:', error);
    }
  };

  const checkPermissions = async () => {
    const { status } = await Notifications.getPermissionsAsync();
    setPermissionStatus(status);
    if (status === Notifications.PermissionStatus.GRANTED) {
      await ensureNotificationChannel();
      await syncPushToken();
    }
  };

  useEffect(() => {
    let isMounted = true;
    const runCheck = async () => {
      const { status } = await Notifications.getPermissionsAsync();
      if (!isMounted) return;
      setPermissionStatus(status);
      if (status === Notifications.PermissionStatus.GRANTED) {
        await ensureNotificationChannel();
        if (!isMounted) return;
        await syncPushToken();
      }
    };

    void runCheck();

    const subscription = AppState.addEventListener('change', (nextAppState: AppStateStatus) => {
      if (nextAppState === 'active') {
        void runCheck(); // Recheck when app comes to foreground (user might have changed it in OS settings)
      }
    });

    return () => {
      isMounted = false;
      subscription.remove();
    };
  }, []);

  const requestPermissions = async () => {
    await ensureNotificationChannel();

    const { status } = await Notifications.requestPermissionsAsync();
    setPermissionStatus(status);

    if (status === Notifications.PermissionStatus.GRANTED) {
      await syncPushToken();
    }

    return status;
  };

  return {
    permissionStatus,
    isGranted: permissionStatus === Notifications.PermissionStatus.GRANTED,
    requestPermissions,
    checkPermissions,
  };
}
