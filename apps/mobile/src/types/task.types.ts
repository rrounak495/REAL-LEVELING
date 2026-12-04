/**
 * types/task.types.ts — Custom Task Data Model
 *
 * Sprint 3: Custom Task System
 * Single source of truth for all custom task types.
 */

/** Repeat frequency for custom tasks ('weekdays' kept for legacy rows) */
export type TaskRepeat = 'once' | 'daily' | 'date' | 'weekdays';

/** Time slot for custom tasks */
export type TaskTimeSlot = 'morning' | 'afternoon' | 'evening' | 'custom';

/** Reminder mode: mutually exclusive between local notification and native alarm */
export type TaskReminderMode = 'notification' | 'alarm';

/** XP values mapped to repeat frequency — exactly 10 XP per custom task upon completion */
export const TASK_XP_MAP: Record<TaskRepeat, number> = {
  once: 10,
  daily: 10,
  date: 10,
  weekdays: 10,
} as const;

/** Core custom task entity */
export interface CustomTask {
  /** Unique identifier (auto-generated) */
  id: string;
  /** Task title (trimmed, non-empty) */
  title: string;
  /** Optional task notes / description */
  notes?: string | undefined;
  /** Time slot or custom time string */
  timeSlot: TaskTimeSlot;
  /** Custom time value (e.g. "7:30 pm") — only set when timeSlot is 'custom' */
  customTime?: string | undefined;
  /** Repeat frequency */
  repeat: TaskRepeat;
  /** Local scheduled date "YYYY-MM-DD" when repeat is 'date' */
  scheduledDate?: string | undefined;
  /** Reminder mode: local notification vs native alarm */
  reminderMode?: TaskReminderMode | undefined;
  /** XP reward (auto-calculated from repeat) */
  xp: number;
  /** Whether the task is completed */
  completed: boolean;
  /** ISO timestamp of completion */
  completedAt?: string | undefined;
  /** ISO timestamp of creation */
  createdAt: string;
  /** ISO timestamp of last update */
  updatedAt: string;
  /** Additional metadata (notificationId, etc.) */
  metadata?: Record<string, any> | undefined;
}

/** Fields required to create a new task */
export interface CreateTaskInput {
  id?: string;
  title: string;
  notes?: string | undefined;
  timeSlot: TaskTimeSlot;
  customTime?: string | undefined;
  repeat: TaskRepeat;
  scheduledDate?: string | undefined;
  reminderMode?: TaskReminderMode | undefined;
  allowInexactAlarmFallback?: boolean | undefined;
  alarmRingtoneUri?: string | null | undefined;
  alarmRingtoneTitle?: string | null | undefined;
  xp_reward?: number | undefined;
}

/** Fields allowed when editing a task */
export interface UpdateTaskInput {
  title?: string;
  notes?: string | null | undefined;
  timeSlot?: TaskTimeSlot;
  customTime?: string | null | undefined;
  repeat?: TaskRepeat;
  scheduledDate?: string | undefined;
  reminderMode?: TaskReminderMode | undefined;
  allowInexactAlarmFallback?: boolean | undefined;
  alarmRingtoneUri?: string | null | undefined;
  alarmRingtoneTitle?: string | null | undefined;
  xp_reward?: number | undefined;
  metadata?: Record<string, any> | undefined;
}

// ── FUTURE EXTENSION POINTS (Sprint 7) ──────────────────────────────────────

/**
 * Extension for Backend Sync (Supabase)
 * Used for online backup, multi-device, and offline-first queue resolution.
 */
export interface SyncMetadata {
  /** If false, needs syncing to cloud */
  isSynced: boolean;
  /** Server-issued ID */
  serverId?: string;
  /** Conflict resolution timestamp */
  lastSyncedAt?: string;
}

/**
 * Extension for AI Task Generation
 * Used to let the AI dynamically suggest and adjust task difficulty.
 */
export interface AITaskContext {
  isAiGenerated: boolean;
  aiConfidenceScore?: number;
  aiSuggestedDifficulty?: 'easy' | 'normal' | 'hard';
}

/**
 * Extension for Boss Battles & RPG Mechanics
 * Used when tasks deal damage to a daily boss instead of just giving XP.
 */
export interface RPGCombatMetadata {
  dealsDamage: boolean;
  damageAmount?: number;
  elementalType?: 'strength' | 'intelligence' | 'endurance';
}
