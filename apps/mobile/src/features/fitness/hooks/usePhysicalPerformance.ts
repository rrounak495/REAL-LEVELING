/**
 * src/features/fitness/hooks/usePhysicalPerformance.ts
 *
 * Hook for consuming live Physical Performance & Pedometer metrics.
 */
import { useEffect, useState, useCallback } from 'react';
import { useAuthStore } from '@/store/auth.store';
import { useProfileQueries } from '@/hooks/useProfileQueries';
import {
  pedometerService,
  type PhysicalPerformanceData,
} from '../services/PedometerTrackingService';

export function usePhysicalPerformance() {
  const session = useAuthStore((state) => state.session);
  const userId = session?.user?.id;
  const { profileData } = useProfileQueries();
  const totalWorkouts = profileData?.stats?.totalWorkouts ?? 0;

  const [performanceData, setPerformanceData] = useState<PhysicalPerformanceData>(() =>
    pedometerService.getCurrentData(),
  );

  useEffect(() => {
    pedometerService.setWorkoutsCount(totalWorkouts);
  }, [totalWorkouts]);

  useEffect(() => {
    if (!userId) return;

    let isMounted = true;

    // Start tracking and listen to real-time updates
    pedometerService.startTracking(userId, totalWorkouts).then((initialData) => {
      if (isMounted) {
        setPerformanceData(initialData);
      }
    });

    const unsubscribe = pedometerService.subscribe((data) => {
      if (isMounted) {
        setPerformanceData(data);
      }
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [userId]);

  const requestPermission = useCallback(async () => {
    return await pedometerService.requestPermissions();
  }, []);

  const setTrackingEnabled = useCallback(async (enabled: boolean) => {
    return await pedometerService.setTrackingEnabled(enabled);
  }, []);

  const refresh = useCallback(async () => {
    if (userId) {
      await pedometerService.syncToCloud(true);
    }
  }, [userId]);

  return {
    ...performanceData,
    workoutsCount: totalWorkouts,
    requestPermission,
    setTrackingEnabled,
    refresh,
  };
}
