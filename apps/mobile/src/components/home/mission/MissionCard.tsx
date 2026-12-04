/**
 * MissionCard.tsx — Daily Compulsory Quest Card
 *
 * Implements the 4 daily compulsory challenge task cards:
 * 1. Fitness
 * 2. Hydration
 * 3. Deep Work
 * 4. Mindfulness & Recovery
 *
 * Features:
 * - Distinct, verified vector SVG icons for all 4 categories (no repeated generic drops).
 * - Clean category title heading with non-duplicated instruction body.
 * - Full text visibility with natural multi-line wrapping (no truncated "...").
 * - Gold XP reward badge without duplicate stat clutter.
 * - Interactive completion circle hooked into existing XP/streak backend RPC flow.
 */
import React, { memo, useCallback, useState } from 'react';
import { View, Text, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  withSpring,
} from 'react-native-reanimated';
import { MissionCompletionModal } from './MissionCompletionModal';
import {
  COMPULSORY_CONFIGS,
  resolveCompulsoryCategory,
  getInstructionText,
  CategoryIcon,
} from './missionCategories';
import { fontFamily, useTheme } from '@/theme';
import type { Mission, MissionAction } from '@/types/mission.types';

export interface MissionCardProps extends MissionAction {
  readonly mission: Mission;
}

export const MissionCard = memo(function MissionCard({
  mission,
  onComplete,
  // eslint-disable-next-line unused-imports/no-unused-vars
  onUpdateProgress: _onUpdateProgress,
}: MissionCardProps) {
  const { isLight } = useTheme();
  const [confirmVisible, setConfirmVisible] = useState(false);
  const cardScale = useSharedValue(1);

  const categoryType = resolveCompulsoryCategory(mission);
  const config = COMPULSORY_CONFIGS[categoryType];
  const instructionText = getInstructionText(mission, config.title);

  const isCompleted = mission.status === 'completed';
  const isCompleting = !isCompleted && !!mission.isCompleting;
  const isInteractive = !isCompleted && !isCompleting;

  const handlePressIn = useCallback(() => {
    if (!isInteractive) return;
    cardScale.value = withTiming(0.98, { duration: 100 });
  }, [isInteractive, cardScale]);

  const handlePressOut = useCallback(() => {
    if (!isInteractive) return;
    cardScale.value = withSpring(1, { damping: 15 });
  }, [isInteractive, cardScale]);

  const handlePress = useCallback(() => {
    if (isInteractive && onComplete) {
      setConfirmVisible(true);
    }
  }, [isInteractive, onComplete]);

  const cardAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: cardScale.value }],
  }));

  const xpReward = mission.reward?.xp || 20;

  return (
    <>
      <Animated.View
        style={[
          styles.card,
          {
            borderColor: isCompleted ? 'rgba(255, 255, 255, 0.06)' : config.borderColor,
          },
          isCompleted && styles.cardCompleted,
          isLight && {
            backgroundColor: isCompleted ? '#F1F5F9' : '#FFFFFF',
            borderColor: isCompleted ? '#E2E6EF' : config.borderColor,
            shadowColor: 'rgba(0,0,0,0.05)',
          },
          cardAnimStyle,
        ]}
      >
        {/* Left vertical accent indicator */}
        <View
          style={[
            styles.accentBar,
            {
              backgroundColor: config.accentColor,
              opacity: isCompleted ? 0.25 : 1,
            },
          ]}
        />

        <Pressable
          accessibilityHint="Double tap to mark this mission complete"
          accessibilityLabel={`${config.title} task. ${instructionText}. Reward: ${xpReward} XP. Status: ${
            isCompleted ? 'Completed' : 'Pending'
          }`}
          accessibilityRole="button"
          accessibilityState={{ disabled: !isInteractive, checked: isCompleted }}
          disabled={!isInteractive}
          style={styles.innerPressable}
          onPress={handlePress}
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
        >
          {/* Left Category Icon Chip */}
          <View
            style={[
              styles.iconChip,
              {
                backgroundColor: isCompleted ? 'rgba(255, 255, 255, 0.03)' : config.iconBg,
                borderColor: isCompleted ? 'rgba(255, 255, 255, 0.08)' : config.borderColor,
              },
            ]}
          >
            <CategoryIcon category={categoryType} size={24} />
          </View>

          {/* Middle Content: Title, Instructions, XP */}
          <View style={styles.content}>
            {/* Category Heading (shown once) */}
            <Text
              maxFontSizeMultiplier={1.2}
              style={[
                styles.categoryTitle,
                isLight && { color: '#172033' },
                isCompleted && styles.titleCompleted,
              ]}
            >
              {config.title}
            </Text>

            {/* Instruction text (full text wraps naturally without truncation) */}
            {instructionText ? (
              <Text
                maxFontSizeMultiplier={1.2}
                style={[
                  styles.instructionText,
                  isLight && { color: '#536174' },
                  isCompleted && styles.instructionCompleted,
                ]}
              >
                {instructionText}
              </Text>
            ) : null}

            {/* Numeric Progress (e.g., Step Tracker if present) */}
            {mission.metadata?.progressType === 'numeric' && mission.targetValue ? (
              <View style={styles.numericProgressContainer}>
                <Text style={styles.numericProgressLabel}>
                  {mission.id === 'foundation_walking' ? "Today's Steps" : 'Progress'}
                </Text>
                <Text style={styles.numericProgressText}>
                  {(mission.currentProgress || 0).toLocaleString()} /{' '}
                  {mission.targetValue.toLocaleString()}
                </Text>
              </View>
            ) : null}

            {/* XP Reward Badge */}
            <View style={styles.metaRow}>
              <View style={styles.xpBadge}>
                <Text style={styles.xpBadgeText}>+{xpReward} XP</Text>
              </View>
            </View>
          </View>

          {/* Right Completion Check Circle */}
          <View style={styles.statusContainer}>
            {isCompleting ? (
              <View
                style={[
                  styles.statusCircle,
                  styles.completingCircle,
                  { borderColor: config.accentColor },
                ]}
              >
                <ActivityIndicator color={config.accentColor} size="small" />
              </View>
            ) : isCompleted ? (
              <View
                style={[
                  styles.statusCircle,
                  styles.completedCircle,
                  { backgroundColor: config.accentColor, borderColor: config.accentColor },
                ]}
              >
                <Text style={styles.checkmarkText}>✓</Text>
              </View>
            ) : (
              <View
                style={[
                  styles.statusCircle,
                  styles.pendingCircle,
                  isLight && { backgroundColor: '#F8FAFC', borderColor: '#E2E6EF' },
                  { borderColor: config.borderColor },
                ]}
              />
            )}
          </View>
        </Pressable>
      </Animated.View>

      {/* Confirmation Modal before completion */}
      <MissionCompletionModal
        visible={confirmVisible}
        onCancel={() => setConfirmVisible(false)}
        onConfirm={() => {
          setConfirmVisible(false);
          if (isInteractive) {
            onComplete?.(mission.id);
          }
        }}
      />
    </>
  );
});

// ── Styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  card: {
    backgroundColor: 'rgba(10, 13, 26, 0.95)', // Deep obsidian background
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 4,
    marginVertical: 1,
  },
  cardCompleted: {
    backgroundColor: 'rgba(10, 13, 26, 0.55)',
    shadowOpacity: 0.1,
    elevation: 1,
  },
  accentBar: {
    position: 'absolute',
    top: 14,
    bottom: 14,
    left: 0,
    width: 3.5,
    borderRadius: 2,
  },
  innerPressable: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingLeft: 16,
    paddingRight: 16,
    gap: 14,
  },
  iconChip: {
    width: 52,
    height: 52,
    borderRadius: 15,
    borderWidth: 1.2,
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    gap: 4,
  },
  categoryTitle: {
    fontFamily: fontFamily.exo2.bold,
    fontSize: 16,
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  titleCompleted: {
    color: '#64748B',
    textDecorationLine: 'line-through',
  },
  instructionText: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 13,
    color: '#94A3B8',
    lineHeight: 18,
    // Fully readable: wraps across lines without truncation
  },
  instructionCompleted: {
    color: '#475569',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 3,
  },
  xpBadge: {
    backgroundColor: 'rgba(251, 191, 36, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.32)',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  xpBadgeText: {
    fontFamily: fontFamily.mono.semiBold,
    fontSize: 11,
    color: '#FBBF24',
    letterSpacing: 0.5,
  },
  statusContainer: {
    width: 32,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  statusCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pendingCircle: {
    borderWidth: 1.8,
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
  },
  completingCircle: {
    borderWidth: 1.8,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },
  completedCircle: {
    borderWidth: 1.8,
  },
  checkmarkText: {
    fontSize: 15,
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
  numericProgressContainer: {
    marginTop: 4,
    marginBottom: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    alignSelf: 'flex-start',
  },
  numericProgressLabel: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 10,
    color: '#94A3B8',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  numericProgressText: {
    fontFamily: fontFamily.mono.semiBold,
    fontSize: 12,
    color: '#F8FAFC',
  },
});
