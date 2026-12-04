import React from 'react';
import { StyleSheet, View, Text } from 'react-native';
import {
  Flame,
  Crown,
  Dumbbell,
  Award,
  Lock,
  Check,
  CheckCircle2,
  Clock,
} from 'lucide-react-native';
import Svg, { Path } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { fontFamily, useTheme } from '@/theme';
import { type MergedAchievement } from '@/hooks/useAchievementQueries';

interface AchievementCardProps {
  achievement: MergedAchievement;
}

// Custom runner SVG for squats and running
function SquatRunnerIcon({ color = '#10B981', size = 26 }: { color?: string; size?: number }) {
  return (
    <Svg fill="none" height={size} viewBox="0 0 24 24" width={size}>
      <Path
        d="M13.5 5.5C14.6046 5.5 15.5 4.60457 15.5 3.5C15.5 2.39543 14.6046 1.5 13.5 1.5C12.3954 1.5 11.5 2.39543 11.5 3.5C11.5 4.60457 12.3954 5.5 13.5 5.5Z"
        fill={color}
      />
      <Path
        d="M6 10L10 8.5L12.5 12L15 10.5L18 12"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2.2}
      />
      <Path
        d="M10 13.5L9 18L5 19.5"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2.2}
      />
      <Path
        d="M12.5 12L15.5 16L19 16.5"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2.2}
      />
    </Svg>
  );
}

function SprinterIcon({ color = '#F59E0B', size = 26 }: { color?: string; size?: number }) {
  return (
    <Svg fill="none" height={size} viewBox="0 0 24 24" width={size}>
      <Path
        d="M15 4C16.1046 4 17 3.10457 17 2C17 0.89543 16.1046 0 15 0C13.8954 0 13 0.89543 13 2C13 3.10457 13.8954 4 15 4Z"
        fill={color}
      />
      <Path
        d="M7 11L11 8L14 10.5L18 8.5"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2.2}
      />
      <Path
        d="M11 8L9.5 13L6 15"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2.2}
      />
      <Path
        d="M14 10.5L16 15.5L19 21"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2.2}
      />
      <Path
        d="M9.5 13L13 17"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2.2}
      />
    </Svg>
  );
}

export function AchievementCard({ achievement }: AchievementCardProps) {
  const { t } = useTranslation();
  const { isLight } = useTheme();

  const isUnlocked = achievement.isUnlocked;
  const safeReqValue =
    Number(achievement.requirement_value) > 0 ? Number(achievement.requirement_value) : 1;
  const safeCurrentProgress = Number(achievement.currentProgress) || 0;
  const isInProgress = !isUnlocked && safeCurrentProgress > 0;

  const progressRatio = safeCurrentProgress / safeReqValue;
  const progressPercent = Number.isFinite(progressRatio)
    ? Math.min(100, Math.max(0, progressRatio * 100))
    : 0;

  // Determine Icon & Theme colors based on requirement_type / title
  const getBadgeConfig = () => {
    switch (achievement.requirement_type) {
      case 'longest_streak':
        return {
          icon: <Flame color="#F59E0B" size={26} />,
          circleBg: 'rgba(245, 158, 11, 0.12)',
          borderColor: 'rgba(245, 158, 11, 0.35)',
        };
      case 'current_level':
        return {
          icon: <Crown color="#C084FC" size={26} />,
          circleBg: 'rgba(168, 85, 247, 0.14)',
          borderColor: 'rgba(168, 85, 247, 0.4)',
        };
      case 'total_pushups':
        return {
          icon: <Dumbbell color="#38BDF8" size={26} />,
          circleBg: 'rgba(56, 189, 248, 0.12)',
          borderColor: 'rgba(56, 189, 248, 0.35)',
        };
      case 'total_squats':
        return {
          icon: <SquatRunnerIcon color="#10B981" size={26} />,
          circleBg: 'rgba(16, 185, 129, 0.12)',
          borderColor: 'rgba(16, 185, 129, 0.35)',
        };
      case 'total_running_distance':
        return {
          icon: <SprinterIcon color="#F59E0B" size={26} />,
          circleBg: 'rgba(245, 158, 11, 0.12)',
          borderColor: 'rgba(245, 158, 11, 0.35)',
        };
      default:
        return {
          icon: <Award color="#C084FC" size={26} />,
          circleBg: 'rgba(168, 85, 247, 0.14)',
          borderColor: 'rgba(168, 85, 247, 0.4)',
        };
    }
  };

  const badgeConfig = getBadgeConfig();

  return (
    <View
      accessibilityLabel={`${achievement.name}, ${
        isUnlocked
          ? t('achievementsSection.statusCompleted', 'Completed')
          : isInProgress
            ? t('achievementsSection.statusInProgress', 'In Progress')
            : t('achievementsSection.statusLocked', 'Locked')
      }, ${t('achievementsSection.progressLabel', 'Progress')} ${safeCurrentProgress} of ${safeReqValue}, reward ${achievement.xp_reward} XP`}
      accessibilityRole="summary"
      accessible={true}
      style={[styles.card, isUnlocked && styles.unlockedCard]}
    >
      {/* Left Icon Emblem */}
      <View style={styles.badgeWrapper}>
        <View
          style={[
            styles.iconCircle,
            {
              backgroundColor: badgeConfig.circleBg,
              borderColor: badgeConfig.borderColor,
            },
          ]}
        >
          {badgeConfig.icon}
        </View>

        {/* Mini Corner Sub-badge */}
        <View
          style={[
            styles.miniSubBadge,
            isUnlocked ? styles.miniSubBadgeUnlocked : styles.miniSubBadgeLocked,
          ]}
        >
          {isUnlocked ? <Check color="#FFFFFF" size={10} /> : <Lock color="#C084FC" size={9} />}
        </View>
      </View>

      {/* Center Details */}
      <View style={styles.centerDetails}>
        <Text
          adjustsFontSizeToFit
          maxFontSizeMultiplier={1.1}
          minimumFontScale={0.82}
          numberOfLines={1}
          style={[styles.achievementTitle, isLight && { color: '#172033' }]}
        >
          {achievement.name}
        </Text>
        <Text
          numberOfLines={2}
          style={[styles.achievementDescription, isLight && { color: '#536174' }]}
        >
          {achievement.description}
        </Text>

        {/* Numeric Progress Row */}
        <View style={styles.progressRow}>
          <Text style={[styles.progressLabel, isLight && { color: '#78869A' }]}>
            {t('achievementsSection.progressLabel', 'Progress')}
          </Text>
          <Text style={[styles.progressValue, isLight && { color: '#172033' }]}>
            {safeCurrentProgress} / {safeReqValue}
          </Text>
        </View>

        {/* Progress Bar Track */}
        <View style={[styles.progressTrack, isLight && { backgroundColor: '#E2E6EF' }]}>
          <View
            style={[
              styles.progressFill,
              { width: `${progressPercent}%` },
              isUnlocked && styles.progressFillUnlocked,
            ]}
          />
        </View>
      </View>

      {/* Right Column: Status Badge Pill + Rewards */}
      <View style={styles.rightColumn}>
        {/* Top Status Pill */}
        <View
          style={[
            styles.statusPill,
            isUnlocked
              ? styles.statusPillCompleted
              : isInProgress
                ? styles.statusPillInProgress
                : styles.statusPillLocked,
            isLight && { backgroundColor: '#F1F5F9', borderColor: '#E2E6EF' },
          ]}
        >
          {isUnlocked ? (
            <>
              <CheckCircle2 color="#10B981" size={11} />
              <Text style={styles.statusTextCompleted}>
                {t('achievementsSection.statusCompleted', 'Completed')}
              </Text>
            </>
          ) : isInProgress ? (
            <>
              <Clock color="#C084FC" size={11} />
              <Text style={styles.statusTextInProgress}>
                {t('achievementsSection.statusInProgress', 'In Progress')}
              </Text>
            </>
          ) : (
            <>
              <Lock color="#94A3B8" size={11} />
              <Text style={styles.statusTextLocked}>
                {t('achievementsSection.statusLocked', 'Locked')}
              </Text>
            </>
          )}
        </View>

        {/* Bottom Authoritative XP Reward Only (Zero Coins) */}
        <View style={styles.rewardsContainer}>
          <View style={styles.rewardLine}>
            <Text style={styles.rewardAmount}>+{achievement.xp_reward}</Text>
            <Text style={styles.rewardUnit}> {t('achievementsSection.xp', 'XP')}</Text>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#0E0E1B',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  unlockedCard: {
    borderColor: 'rgba(168, 85, 247, 0.35)',
    backgroundColor: '#121024',
  },
  badgeWrapper: {
    position: 'relative',
    marginRight: 14,
  },
  iconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniSubBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 19,
    height: 19,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#0E0E1B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniSubBadgeLocked: {
    backgroundColor: '#241242',
  },
  miniSubBadgeUnlocked: {
    backgroundColor: '#10B981',
  },
  centerDetails: {
    flex: 1,
    marginRight: 10,
    justifyContent: 'center',
  },
  achievementTitle: {
    color: '#FFFFFF',
    fontSize: 15.5,
    fontFamily: fontFamily.inter.bold,
    marginBottom: 3,
  },
  achievementDescription: {
    color: '#94A3B8',
    fontSize: 12.5,
    fontFamily: fontFamily.inter.regular,
    lineHeight: 16,
    marginBottom: 8,
  },
  progressRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 5,
  },
  progressLabel: {
    color: '#64748B',
    fontSize: 11.5,
    fontFamily: fontFamily.inter.regular,
  },
  progressValue: {
    color: '#F1F5F9',
    fontSize: 12,
    fontFamily: fontFamily.inter.bold,
  },
  progressTrack: {
    height: 5,
    backgroundColor: '#1C1C30',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#8B5CF6',
    borderRadius: 3,
  },
  progressFillUnlocked: {
    backgroundColor: '#10B981',
  },
  rightColumn: {
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    alignSelf: 'stretch',
    minWidth: 80,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 14,
    borderWidth: 1,
  },
  statusPillLocked: {
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  statusPillInProgress: {
    backgroundColor: 'rgba(139, 92, 246, 0.15)',
    borderColor: 'rgba(139, 92, 246, 0.35)',
  },
  statusPillCompleted: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    borderColor: 'rgba(16, 185, 129, 0.4)',
  },
  statusTextLocked: {
    color: '#94A3B8',
    fontSize: 10.5,
    fontFamily: fontFamily.inter.regular,
  },
  statusTextInProgress: {
    color: '#C084FC',
    fontSize: 10.5,
    fontFamily: fontFamily.inter.bold,
  },
  statusTextCompleted: {
    color: '#10B981',
    fontSize: 10.5,
    fontFamily: fontFamily.inter.bold,
  },
  rewardsContainer: {
    alignItems: 'flex-end',
    gap: 1,
    marginTop: 8,
  },
  rewardLine: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  rewardAmount: {
    color: '#FBBF24',
    fontSize: 15,
    fontFamily: fontFamily.inter.bold,
  },
  rewardUnit: {
    color: '#94A3B8',
    fontSize: 11.5,
    fontFamily: fontFamily.inter.semiBold,
  },
});
