/**
 * TaskCard.tsx — Premium Task Card
 *
 * Sprint 1: UI Foundation
 * Layout: Checkbox (left) | Title + Metadata (center) | XP (right)
 * Matches Reference Image 2 exactly.
 * No business logic — pure UI placeholder.
 */
import React, { memo } from 'react';
import { View, Text, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, fontFamily, radius, spacing, useTheme } from '@theme';
import { formatShortDateLabel } from '@/utils/dateKey';

export interface TaskCardData {
  id: string;
  title: string;
  notes?: string | undefined;
  xp: number;
  time?: string | undefined;
  repeat?: string | undefined;
  scheduledDate?: string | undefined;
  reminderMode?: 'notification' | 'alarm' | undefined;
  isCompleted?: boolean | undefined;
  completedAt?: string | undefined;
  isCompleting?: boolean | undefined;
}

interface TaskCardProps {
  task: TaskCardData;
  onPress?: (id: string) => void;
  onToggle?: (id: string) => void;
}

export const TaskCard = memo(function TaskCard({ task, onPress, onToggle }: TaskCardProps) {
  const { isLight } = useTheme();
  const isCompleted = task.isCompleted ?? false;
  const isCompleting = task.isCompleting ?? false;
  const hasNotes = Boolean(task.notes?.trim());

  return (
    <Pressable
      accessibilityHint={isCompleted ? undefined : 'Tap to edit task details'}
      accessibilityLabel={`Task: ${task.title}. ${isCompleted ? 'Completed' : 'Pending'}. ${task.xp} XP.`}
      accessibilityRole="button"
      accessibilityState={{ disabled: isCompleting }}
      disabled={isCompleting}
      style={[
        styles.card,
        isLight && { backgroundColor: '#FFFFFF', borderColor: '#E2E6EF' },
        isCompleted && styles.completedCard,
        isCompleted && isLight && { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' },
      ]}
      onPress={() => onPress?.(task.id)}
    >
      {/* Top Row — Checkbox, Title/Meta, XP */}
      <View style={styles.topRow}>
        {/* Left — Checkbox (hidden on non-completable Upcoming cards so taps edit cleanly) */}
        {(onToggle || isCompleted) && (
          <Pressable
            accessibilityLabel={
              isCompleted
                ? `Task ${task.title} is completed`
                : isCompleting
                  ? `Completing ${task.title}...`
                  : `Complete ${task.title}`
            }
            accessibilityRole="checkbox"
            accessibilityState={{ checked: isCompleted, disabled: isCompleted || isCompleting }}
            disabled={isCompleted || isCompleting}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            style={[
              styles.checkbox,
              isLight && !isCompleted && { borderColor: '#7C3AED', backgroundColor: '#FFFFFF' },
              isCompleted && styles.checkboxCompleted,
              isCompleting && styles.checkboxCompleting,
            ]}
            onPress={() => onToggle?.(task.id)}
          >
            {isCompleting ? (
              <ActivityIndicator color={colors.purple[300]} size="small" />
            ) : isCompleted ? (
              <Text style={styles.checkmark}>✓</Text>
            ) : null}
          </Pressable>
        )}

        {/* Center — Title + Metadata */}
        <View style={styles.content}>
          <Text
            numberOfLines={1}
            style={[
              styles.title,
              isLight && { color: '#172033' },
              isCompleted && styles.completedTitle,
              isCompleted && isLight && { color: '#78869A' },
            ]}
          >
            {task.title}
          </Text>

          {/* Metadata Row */}
          {!isCompleted && (task.time || task.repeat) && (
            <View style={styles.metaRow}>
              {task.time && (
                <View style={styles.metaItem}>
                  <Text style={styles.metaIcon}>{task.reminderMode === 'alarm' ? '⏰' : '🔔'}</Text>
                  <Text style={[styles.metaText, isLight && { color: '#536174' }]}>
                    {task.time}
                  </Text>
                </View>
              )}
              {task.repeat === 'date' && task.scheduledDate ? (
                <View style={styles.metaItem}>
                  <Text style={styles.metaIcon}>📅</Text>
                  <Text style={[styles.metaText, isLight && { color: '#536174' }]}>
                    {formatShortDateLabel(task.scheduledDate)}
                  </Text>
                </View>
              ) : (
                task.repeat && (
                  <View style={styles.metaItem}>
                    <Text style={styles.metaIcon}>🔁</Text>
                    <Text style={[styles.metaText, isLight && { color: '#536174' }]}>
                      {task.repeat}
                    </Text>
                  </View>
                )
              )}
            </View>
          )}

          {/* Completed timestamp */}
          {isCompleted && task.completedAt && (
            <Text style={styles.completedTime}>completed at {task.completedAt}</Text>
          )}
        </View>

        {/* Right — XP */}
        <Text
          style={[styles.xp, isLight && { color: '#7138D4' }, isCompleted && styles.completedXp]}
        >
          +{task.xp} XP
        </Text>
      </View>

      {/* Notes Box — Below the metadata row, rendered ONLY if task has notes */}
      {hasNotes && (
        <View
          style={[
            styles.notesBox,
            isLight && { backgroundColor: '#F6F7FB', borderColor: '#E2E6EF' },
          ]}
        >
          {/* Yellow/Orange Left Section */}
          <View style={styles.notesIconContainer}>
            <Ionicons color="#FFFFFF" name="document-text" size={18} />
          </View>

          {/* Middle Section: Label + Note */}
          <View style={styles.notesTextContainer}>
            <Text style={[styles.notesLabel, isLight && { color: '#536174' }]}>NOTES</Text>
            <Text style={[styles.notesText, isLight && { color: '#172033' }]}>
              {task.notes!.trim()}
            </Text>
          </View>

          {/* Right Chevron Action Button (Interactive details launcher) */}
          <Pressable
            accessibilityHint="Opens task details and notes"
            accessibilityLabel="Task details"
            accessibilityRole="button"
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            style={({ pressed }) => [
              styles.notesChevronBtn,
              isLight
                ? {
                    backgroundColor: pressed ? '#DDD6FE' : '#EDE9FE',
                    borderColor: '#8B5CF6',
                  }
                : {
                    backgroundColor: pressed
                      ? 'rgba(168, 85, 247, 0.35)'
                      : 'rgba(168, 85, 247, 0.22)',
                    borderColor: 'rgba(168, 85, 247, 0.45)',
                  },
              pressed && { transform: [{ scale: 0.92 }] },
            ]}
            onPress={() => onPress?.(task.id)}
          >
            <Ionicons color={isLight ? '#7C3AED' : '#E9D5FF'} name="chevron-forward" size={17} />
          </Pressable>
        </View>
      )}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.bg.surface,
    borderRadius: radius.xl,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: 'rgba(139, 60, 247, 0.12)',
    marginBottom: spacing.listGap,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  completedCard: {
    backgroundColor: 'rgba(16, 185, 129, 0.08)',
    borderColor: 'rgba(16, 185, 129, 0.25)',
  },
  // ── Checkbox ──
  checkbox: {
    width: 28,
    height: 28,
    borderRadius: radius.sm,
    borderWidth: 2,
    borderColor: 'rgba(168, 85, 247, 0.45)',
    backgroundColor: 'rgba(20, 14, 38, 0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  checkboxCompleted: {
    backgroundColor: colors.semantic.success,
    borderColor: colors.semantic.success,
  },
  checkboxCompleting: {
    borderColor: colors.purple[400],
    backgroundColor: 'rgba(168, 85, 247, 0.1)',
  },
  checkmark: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  // ── Content ──
  content: {
    flex: 1,
    justifyContent: 'center',
    marginRight: 12,
  },
  title: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 15,
    color: colors.text.primary,
    letterSpacing: 0.1,
  },
  completedTitle: {
    textDecorationLine: 'line-through',
    color: colors.text.secondary,
  },
  // ── Metadata ──
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 4,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaIcon: {
    fontSize: 10,
  },
  metaText: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 12,
    color: colors.text.muted,
  },
  // ── XP ──
  xp: {
    fontFamily: fontFamily.mono.semiBold,
    fontSize: 13,
    color: colors.purple[300],
    letterSpacing: 0.3,
  },
  completedXp: {
    color: colors.semantic.success,
  },
  // ── Completed Time ──
  completedTime: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 11,
    color: 'rgba(16, 185, 129, 0.7)',
    marginTop: 3,
  },
  // ── Notes Box (IMAGE 2) ──
  notesBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(11, 13, 26, 0.85)',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    marginTop: 12,
    overflow: 'hidden',
    minHeight: 52,
  },
  notesIconContainer: {
    width: 44,
    alignSelf: 'stretch',
    backgroundColor: '#FEB743',
    alignItems: 'center',
    justifyContent: 'center',
  },
  notesTextContainer: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    justifyContent: 'center',
  },
  notesLabel: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 9.5,
    color: '#7E8B9B',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    marginBottom: 3,
  },
  notesText: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 13,
    color: colors.text.primary,
    letterSpacing: 0.15,
    lineHeight: 19,
  },
  notesChevronBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
    alignSelf: 'center',
  },
});
