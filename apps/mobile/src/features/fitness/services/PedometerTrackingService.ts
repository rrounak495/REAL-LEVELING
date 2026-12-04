/**
 * src/features/fitness/services/PedometerTrackingService.ts
 *
 * Production-ready Pedometer & Physical Performance Tracking Service.
 * - Hardware step counter detection & permission handling
 * - User-controlled Tracking ON / OFF toggle with AsyncStorage persistence
 * - Real-time step tracking with local midnight rollover
 * - Configurable stride distance calculation (Estimated Distance)
 * - Verified active minutes estimation from cadence & workout sessions
 * - Offline caching with AsyncStorage and idempotent Supabase synchronization
 * - Accurate diagnostic states (active, tracking_off, permission_required, native_module_missing, hardware_missing)
 */
import { AppState, type AppStateStatus, Platform } from 'react-native';
import { storage } from '@/lib/storage';
import { repositories } from '@/db/repositories';
import type { Pedometer as PedometerNamespace } from 'expo-sensors';

type PedometerType = typeof PedometerNamespace;

let cachedPedometer: PedometerType | null = null;
let isPedometerChecked = false;
let isNativeModuleMissing = false;

/**
 * Safely resolves Pedometer native module.
 * If running in Expo Go or a pre-compiled native build where 'ExponentPedometer'
 * has not yet been linked into the binary, this catches the error and returns null
 * without crashing the app.
 */
function getPedometer(): PedometerType | null {
  if (isPedometerChecked) {
    return cachedPedometer;
  }
  isPedometerChecked = true;
  try {
    // Safe pre-flight check using requireOptionalNativeModule so an unlinked build or Expo Go
    // never throws a noisy 'Cannot find native module ExponentPedometer' error.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { requireOptionalNativeModule } = require('expo-modules-core');
    const nativeMod =
      typeof requireOptionalNativeModule === 'function'
        ? requireOptionalNativeModule('ExponentPedometer')
        : null;

    if (!nativeMod) {
      cachedPedometer = null;
      isNativeModuleMissing = true;
      return null;
    }

    // Dynamic require so missing native module never crashes module evaluation
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const sensors = require('expo-sensors');
    if (sensors && sensors.Pedometer) {
      cachedPedometer = sensors.Pedometer;
      isNativeModuleMissing = false;
      return cachedPedometer;
    }
  } catch {
    // ExponentPedometer native module not linked in current binary
    isNativeModuleMissing = true;
  }
  cachedPedometer = null;
  isNativeModuleMissing = true;
  return null;
}

export type DiagnosticCode =
  | 'active'
  | 'tracking_off'
  | 'permission_required'
  | 'permission_denied'
  | 'native_module_missing'
  | 'hardware_missing'
  | 'unsupported_platform';

export interface PhysicalPerformanceData {
  steps: number;
  distanceKm: number;
  activeMinutes: number;
  workoutsCount: number;
  isSensorAvailable: boolean;
  permissionStatus: 'granted' | 'denied' | 'undetermined' | 'unsupported';
  isTracking: boolean;
  isTrackingEnabled: boolean;
  diagnosticCode: DiagnosticCode;
  lastSyncedAt: string | null;
  activityDate: string;
}

const STORAGE_PREFIX = '@real_leveling:activity_';
const TRACKING_ENABLED_KEY = '@real_leveling:pedometer_tracking_enabled';
const DEFAULT_STRIDE_LENGTH_METERS = 0.762; // 76.2 cm standard adult stride

export class PedometerTrackingService {
  private static instance: PedometerTrackingService | null = null;

  private currentUserId: string | null = null;
  private isSensorAvailable: boolean | null = null;
  private permissionStatus: 'granted' | 'denied' | 'undetermined' | 'unsupported' = 'undetermined';
  private isTrackingEnabled: boolean = true;
  private pedometerSubscription: { remove: () => void } | null = null;
  private appStateSubscription: { remove: () => void } | null = null;

  private todayDateStr: string = '';
  private baseTodaySteps: number = 0;
  private liveSubscriptionSteps: number = 0;
  private activeMinutesToday: number = 0;
  private workoutsCount: number = 0;
  private lastCadenceCheckTime: number = Date.now();
  private lastStepCountForCadence: number = 0;
  private strideLengthMeters: number = DEFAULT_STRIDE_LENGTH_METERS;

  private listeners: Set<(data: PhysicalPerformanceData) => void> = new Set();
  private lastSyncTimestamp: number = 0;
  private syncThrottleMs: number = 20000; // 20s throttle
  private lastDiskSaveTime: number = 0;
  private diskSaveThrottleMs: number = 5000; // 5s throttle for disk writes

  private constructor() {
    this.todayDateStr = this.getLocalDateString();
  }

  public static getInstance(): PedometerTrackingService {
    if (!PedometerTrackingService.instance) {
      PedometerTrackingService.instance = new PedometerTrackingService();
    }
    return PedometerTrackingService.instance;
  }

  /**
   * Helper to format a local calendar date YYYY-MM-DD
   */
  public getLocalDateString(date = new Date()): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  /**
   * Detect if device hardware supports step counting
   */
  public async checkAvailability(): Promise<{
    available: boolean;
    reason: DiagnosticCode;
  }> {
    if (Platform.OS === 'web') {
      this.isSensorAvailable = false;
      this.permissionStatus = 'unsupported';
      return { available: false, reason: 'unsupported_platform' };
    }

    const pedometer = getPedometer();
    if (!pedometer || isNativeModuleMissing) {
      this.isSensorAvailable = false;
      this.permissionStatus = 'unsupported';
      return { available: false, reason: 'native_module_missing' };
    }

    try {
      const available = await pedometer.isAvailableAsync();
      this.isSensorAvailable = !!available;
      if (!available) {
        this.permissionStatus = 'unsupported';
        return { available: false, reason: 'hardware_missing' };
      }
      return { available: true, reason: 'active' };
    } catch {
      isNativeModuleMissing = true;
      this.isSensorAvailable = false;
      this.permissionStatus = 'unsupported';
      return { available: false, reason: 'native_module_missing' };
    }
  }

  /**
   * Check current permission status
   */
  public async getPermissions(): Promise<{
    granted: boolean;
    canAskAgain: boolean;
    status: 'granted' | 'denied' | 'undetermined' | 'unsupported';
  }> {
    const { available } = await this.checkAvailability();
    if (!available) {
      this.permissionStatus = 'unsupported';
      return { granted: false, canAskAgain: false, status: 'unsupported' };
    }

    const pedometer = getPedometer();
    if (!pedometer) {
      this.permissionStatus = 'unsupported';
      return { granted: false, canAskAgain: false, status: 'unsupported' };
    }

    try {
      const perm = await pedometer.getPermissionsAsync();
      const status: 'granted' | 'denied' | 'undetermined' =
        perm.status === 'granted'
          ? 'granted'
          : perm.status === 'denied'
            ? 'denied'
            : 'undetermined';
      this.permissionStatus = status;
      return {
        granted: perm.granted,
        canAskAgain: perm.canAskAgain,
        status,
      };
    } catch {
      this.permissionStatus = 'undetermined';
      return { granted: false, canAskAgain: true, status: 'undetermined' };
    }
  }

  /**
   * Request step tracking permission
   */
  public async requestPermissions(): Promise<{
    granted: boolean;
    status: 'granted' | 'denied' | 'undetermined' | 'unsupported';
  }> {
    const { available } = await this.checkAvailability();
    if (!available) {
      return { granted: false, status: 'unsupported' };
    }

    const pedometer = getPedometer();
    if (!pedometer) {
      return { granted: false, status: 'unsupported' };
    }

    try {
      const perm = await pedometer.requestPermissionsAsync();
      const status: 'granted' | 'denied' | 'undetermined' =
        perm.status === 'granted'
          ? 'granted'
          : perm.status === 'denied'
            ? 'denied'
            : 'undetermined';

      this.permissionStatus = status;

      if (perm.granted && this.currentUserId && this.isTrackingEnabled) {
        await this.startTracking(this.currentUserId);
      }

      this.notifyListeners();
      return { granted: perm.granted, status };
    } catch {
      this.permissionStatus = 'denied';
      return { granted: false, status: 'denied' };
    }
  }

  /**
   * Toggle tracking ON or OFF with persistence
   */
  public async setTrackingEnabled(enabled: boolean): Promise<PhysicalPerformanceData> {
    this.isTrackingEnabled = enabled;
    await storage.setItem(TRACKING_ENABLED_KEY, enabled ? 'true' : 'false');

    if (!enabled) {
      // Pause tracking: remove live listener, commit baseline, flush to storage & cloud
      if (this.pedometerSubscription) {
        this.baseTodaySteps = this.getTotalTodaySteps();
        this.liveSubscriptionSteps = 0;
        this.pedometerSubscription.remove();
        this.pedometerSubscription = null;
      }
      await this.saveLocalCache();
      if (this.currentUserId) {
        await this.syncToCloud(true).catch(() => {});
      }
    } else {
      // Enable tracking: resume AppState listener & subscription if permitted
      this.setupAppStateListener();
      if (this.currentUserId) {
        const { available } = await this.checkAvailability();
        if (available) {
          const { granted } = await this.getPermissions();
          if (granted) {
            await this.queryHardwareTodaySteps();
            this.startLiveSubscription();
          }
        }
      }
    }

    this.notifyListeners();
    return this.getCurrentData();
  }

  /**
   * Initialize and start tracking for the authenticated user
   */
  public async startTracking(
    userId: string,
    initialWorkoutsCount: number = 0,
  ): Promise<PhysicalPerformanceData> {
    this.currentUserId = userId;
    this.workoutsCount = initialWorkoutsCount;

    // 1. Load user tracking preference (default true)
    try {
      const storedPref = await storage.getItem(TRACKING_ENABLED_KEY);
      if (storedPref !== null) {
        this.isTrackingEnabled = storedPref === 'true';
      }
    } catch {
      this.isTrackingEnabled = true;
    }

    // 2. Verify local calendar day rollover
    await this.checkDateRollover();

    // 3. Load stored today cache from AsyncStorage
    await this.loadLocalCache(userId);

    // If user disabled tracking, do not start hardware polling
    if (!this.isTrackingEnabled) {
      this.notifyListeners();
      return this.getCurrentData();
    }

    // 4. Check hardware availability and permissions
    const { granted, status } = await this.getPermissions();
    this.permissionStatus = status;

    if (!granted) {
      this.notifyListeners();
      return this.getCurrentData(status);
    }

    // 5. Query hardware historical steps since local midnight (if supported)
    await this.queryHardwareTodaySteps();

    // 6. Start live sensor listener
    this.startLiveSubscription();

    // 7. Setup AppState listener for background/foreground resumption
    this.setupAppStateListener();

    // 8. Trigger initial background sync
    this.syncToCloud(false).catch(() => {});

    this.notifyListeners();
    return this.getCurrentData('granted');
  }

  /**
   * Query device hardware for steps taken today since local midnight
   */
  private async queryHardwareTodaySteps(): Promise<void> {
    const pedometer = getPedometer();
    if (!pedometer) return;

    try {
      const now = new Date();
      const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);

      const result = await pedometer.getStepCountAsync(midnight, now);
      if (result && typeof result.steps === 'number' && result.steps >= 0) {
        // Hardware step history is authoritative for today
        if (result.steps > this.baseTodaySteps) {
          this.baseTodaySteps = result.steps;
          this.liveSubscriptionSteps = 0;
          await this.saveLocalCache();
        }
      }
    } catch {
      // Pedometer.getStepCountAsync is not supported on all Android chipsets.
      // Falls back seamlessly to watchStepCount accumulator.
    }
  }

  /**
   * Start live subscription to watch steps while app is active
   */
  private startLiveSubscription(): void {
    if (!this.isTrackingEnabled) return;

    const pedometer = getPedometer();
    if (!pedometer) return;

    if (this.pedometerSubscription) {
      this.pedometerSubscription.remove();
      this.pedometerSubscription = null;
    }

    try {
      this.lastStepCountForCadence = this.getTotalTodaySteps();
      this.lastCadenceCheckTime = Date.now();

      this.pedometerSubscription = pedometer.watchStepCount((result) => {
        if (!this.isTrackingEnabled) return;
        if (result && typeof result.steps === 'number') {
          // Mid-walk midnight rollover check
          const currentDate = this.getLocalDateString();
          if (this.todayDateStr && this.todayDateStr !== currentDate) {
            this.checkDateRollover().catch(() => {});
            return;
          }

          this.liveSubscriptionSteps = result.steps;
          this.processCadenceAndActiveMinutes();

          // Throttled local disk save to protect battery and UI thread
          const now = Date.now();
          if (now - this.lastDiskSaveTime > this.diskSaveThrottleMs) {
            this.lastDiskSaveTime = now;
            this.saveLocalCache().catch(() => {});
          }

          this.notifyListeners();
          this.syncToCloud(false).catch(() => {});
        }
      });
    } catch (err) {
      console.warn('[PedometerTrackingService] watchStepCount failed:', err);
    }
  }

  /**
   * Analyze step cadence to credit verified active minutes
   * (walking briskly at >= 95 steps/min counts as active minutes)
   */
  private processCadenceAndActiveMinutes(): void {
    const now = Date.now();
    const elapsedSeconds = (now - this.lastCadenceCheckTime) / 1000;

    if (elapsedSeconds >= 60) {
      const currentTotal = this.getTotalTodaySteps();
      const stepsInWindow = currentTotal - this.lastStepCountForCadence;
      const cadenceStepsPerMin = (stepsInWindow / elapsedSeconds) * 60;

      // If walking cadence >= 95 steps/minute, credit active minute
      if (cadenceStepsPerMin >= 95) {
        const minutesToAdd = Math.floor(elapsedSeconds / 60);
        this.activeMinutesToday += minutesToAdd;
      }

      this.lastCadenceCheckTime = now;
      this.lastStepCountForCadence = currentTotal;
    }
  }

  public getTotalTodaySteps(): number {
    return Math.max(0, this.baseTodaySteps + this.liveSubscriptionSteps);
  }

  public getTodayDistanceKm(): number {
    const steps = this.getTotalTodaySteps();
    return Number(((steps * this.strideLengthMeters) / 1000).toFixed(1));
  }

  public getTodayActiveMinutes(): number {
    return Math.max(0, this.activeMinutesToday);
  }

  public setWorkoutsCount(count: number): void {
    this.workoutsCount = Math.max(0, count);
    this.notifyListeners();
  }

  /**
   * Check for local calendar day rollover (midnight transition)
   */
  private async checkDateRollover(): Promise<void> {
    const today = this.getLocalDateString();
    if (this.todayDateStr && this.todayDateStr !== today) {
      // Date has rolled over!
      // 1. Flush yesterday's totals to cloud
      if (this.currentUserId) {
        await this.syncToCloud(true);
      }
      // 2. Reset counters for new day
      this.todayDateStr = today;
      this.baseTodaySteps = 0;
      this.liveSubscriptionSteps = 0;
      this.activeMinutesToday = 0;
      this.lastStepCountForCadence = 0;
      this.lastCadenceCheckTime = Date.now();

      // 3. Restart subscription baseline if enabled
      if (this.pedometerSubscription && this.isTrackingEnabled) {
        this.startLiveSubscription();
      }
      await this.saveLocalCache();
    } else {
      this.todayDateStr = today;
    }
  }

  /**
   * AppState listener to handle backgrounding and foregrounding
   */
  private setupAppStateListener(): void {
    if (this.appStateSubscription) return;

    this.appStateSubscription = AppState.addEventListener(
      'change',
      async (nextAppState: AppStateStatus) => {
        if (!this.isTrackingEnabled) return;

        if (nextAppState === 'active') {
          await this.checkDateRollover();
          await this.queryHardwareTodaySteps();
          // Reset cadence baseline on foreground resumption to prevent artificial cadence skew
          this.lastCadenceCheckTime = Date.now();
          this.lastStepCountForCadence = this.getTotalTodaySteps();
          if (!this.pedometerSubscription) {
            this.startLiveSubscription();
          }
          this.notifyListeners();
        } else if (nextAppState === 'background' || nextAppState === 'inactive') {
          // Commit accumulated steps before suspension
          this.baseTodaySteps = this.getTotalTodaySteps();
          this.liveSubscriptionSteps = 0;
          // Tear down subscription on background to prevent cumulative double-counting upon resume
          if (this.pedometerSubscription) {
            this.pedometerSubscription.remove();
            this.pedometerSubscription = null;
          }
          await this.saveLocalCache();
          await this.syncToCloud(true);
        }
      },
    );
  }

  /**
   * Load stored cache from AsyncStorage
   */
  private async loadLocalCache(userId: string): Promise<void> {
    try {
      const raw = await storage.getItem(`${STORAGE_PREFIX}${userId}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.activityDate === this.todayDateStr) {
          this.baseTodaySteps = Math.max(this.baseTodaySteps, parsed.steps || 0);
          this.activeMinutesToday = Math.max(this.activeMinutesToday, parsed.activeMinutes || 0);
          if (parsed.workoutsCount !== undefined) {
            this.workoutsCount = Math.max(this.workoutsCount, parsed.workoutsCount);
          }
        }
      }
    } catch {
      // Storage read failure ignored gracefully
    }
  }

  /**
   * Save current activity to local AsyncStorage
   */
  private async saveLocalCache(): Promise<void> {
    if (!this.currentUserId) return;
    try {
      const data = {
        activityDate: this.todayDateStr,
        steps: this.getTotalTodaySteps(),
        distanceKm: this.getTodayDistanceKm(),
        activeMinutes: this.getTodayActiveMinutes(),
        workoutsCount: this.workoutsCount,
        updatedAt: new Date().toISOString(),
      };
      await storage.setItem(`${STORAGE_PREFIX}${this.currentUserId}`, JSON.stringify(data));
    } catch {
      // Storage write failure ignored gracefully
    }
  }

  /**
   * Synchronize local physical performance to Supabase
   */
  public async syncToCloud(force: boolean = false): Promise<void> {
    if (!this.currentUserId) return;

    const now = Date.now();
    if (!force && now - this.lastSyncTimestamp < this.syncThrottleMs) {
      return;
    }
    this.lastSyncTimestamp = now;

    const steps = this.getTotalTodaySteps();
    const distanceKm = this.getTodayDistanceKm();
    const activeMinutes = this.getTodayActiveMinutes();

    try {
      const res = await repositories.activity.syncActivity(
        this.currentUserId,
        this.todayDateStr,
        steps,
        distanceKm,
        activeMinutes,
        this.workoutsCount,
      );

      if (res.success && res.data) {
        const currentTotal = this.getTotalTodaySteps();
        // Reconcile only if server strictly has higher count from another device
        if (res.data.steps > currentTotal) {
          this.baseTodaySteps = res.data.steps;
          this.liveSubscriptionSteps = 0;
          if (this.pedometerSubscription && this.isTrackingEnabled) {
            this.startLiveSubscription();
          }
        }
        if (res.data.activeMinutes > this.activeMinutesToday) {
          this.activeMinutesToday = res.data.activeMinutes;
        }
        await this.saveLocalCache();
        this.notifyListeners();
      }
    } catch {
      // Cloud sync failure does not affect local real tracking
    }
  }

  /**
   * Snapshot current state
   */
  public getCurrentData(
    permissionStatusOverride?: 'granted' | 'denied' | 'undetermined' | 'unsupported',
  ): PhysicalPerformanceData {
    let diagnostic: DiagnosticCode = 'active';

    if (!this.isTrackingEnabled) {
      diagnostic = 'tracking_off';
    } else if (Platform.OS === 'web') {
      diagnostic = 'unsupported_platform';
    } else if (isNativeModuleMissing || !getPedometer()) {
      diagnostic = 'native_module_missing';
    } else if (this.isSensorAvailable === false) {
      diagnostic = 'hardware_missing';
    } else {
      const perm = permissionStatusOverride || this.permissionStatus;
      if (perm === 'denied') {
        diagnostic = 'permission_denied';
      } else if (perm !== 'granted') {
        diagnostic = 'permission_required';
      } else {
        diagnostic = 'active';
      }
    }

    const isAvail = this.isSensorAvailable === true && !isNativeModuleMissing;

    return {
      steps: this.getTotalTodaySteps(),
      distanceKm: this.getTodayDistanceKm(),
      activeMinutes: this.getTodayActiveMinutes(),
      workoutsCount: this.workoutsCount,
      isSensorAvailable: isAvail,
      permissionStatus: permissionStatusOverride || this.permissionStatus,
      isTracking: !!this.pedometerSubscription && this.isTrackingEnabled,
      isTrackingEnabled: this.isTrackingEnabled,
      diagnosticCode: diagnostic,
      lastSyncedAt: this.lastSyncTimestamp ? new Date(this.lastSyncTimestamp).toISOString() : null,
      activityDate: this.todayDateStr,
    };
  }

  /**
   * Subscription for reactive UI hooks
   */
  public subscribe(listener: (data: PhysicalPerformanceData) => void): () => void {
    this.listeners.add(listener);
    listener(this.getCurrentData());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notifyListeners(): void {
    const data = this.getCurrentData();
    this.listeners.forEach((l) => l(data));
  }

  public stopTracking(): void {
    if (this.pedometerSubscription) {
      this.pedometerSubscription.remove();
      this.pedometerSubscription = null;
    }
    if (this.appStateSubscription) {
      this.appStateSubscription.remove();
      this.appStateSubscription = null;
    }
    this.notifyListeners();
  }
}

export const pedometerService = PedometerTrackingService.getInstance();
