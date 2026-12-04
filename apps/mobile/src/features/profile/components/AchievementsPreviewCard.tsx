/**
 * src/features/profile/components/AchievementsPreviewCard.tsx
 *
 * Premium Achievements Preview Section for the Profile Screen.
 * Dynamic theme adaptation for Dark and Light modes.
 */
import React from 'react';
import { StyleSheet, View, Text, Pressable } from 'react-native';
import { Award, Lock, CheckCircle2, ChevronRight, Zap } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useTheme, fontFamily } from '@theme';
import { useAchievements } from '@/hooks/useAchievementQueries';
import { useTranslation } from 'react-i18next';

export function AchievementsPreviewCard() {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors, isLight } = useTheme();
  const { data: achievements, isLoading } = useAchievements();

  // Count active tracks (excluding superseded streak milestones to avoid numerator > denominator)
  const unlockedCount =
    achievements?.filter((a) => a.isUnlocked && !a.isSupersededMilestone).length || 0;
  const totalCount = achievements?.filter((a) => !a.isSupersededMilestone).length || 0;

  const previewItems = achievements?.filter((a) => !a.isSupersededMilestone).slice(0, 2) || [];
  const accentColor = isLight ? '#7138D4' : '#A78BFA';

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: isLight ? '#FFFFFF' : '#13111C',
          borderColor: isLight ? '#E2E6EF' : 'rgba(255, 255, 255, 0.08)',
        },
      ]}
    >
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={[styles.headerTitle, { color: isLight ? '#536174' : colors.text.muted }]}>
            {t('profile.achievements', 'ACHIEVEMENTS')}
          </Text>
          <View style={[styles.countBadge, isLight && styles.countBadgeLight]}>
            <Text style={[styles.countBadgeText, isLight && styles.countBadgeTextLight]}>
              {unlockedCount} / {totalCount}
            </Text>
          </View>
        </View>
        <Pressable
          hitSlop={8}
          style={styles.viewAllBtn}
          onPress={() => router.push('/(app)/profile/achievements')}
        >
          <Text style={[styles.viewAllText, { color: accentColor }]}>
            {t('common.viewAll', 'VIEW ALL')}
          </Text>
          <ChevronRight color={accentColor} size={14} />
        </Pressable>
      </View>

      {isLoading ? (
        <View style={styles.emptyWrap}>
          <Text style={[styles.emptyText, { color: isLight ? '#78869A' : colors.text.muted }]}>
            {t('common.loading', 'Loading achievements...')}
          </Text>
        </View>
      ) : previewItems.length === 0 ? (
        <View style={styles.emptyWrap}>
          <Text style={[styles.emptyText, { color: isLight ? '#78869A' : colors.text.muted }]}>
            {t('common.empty', 'No achievements available')}
          </Text>
        </View>
      ) : (
        <View style={styles.list}>
          {previewItems.map((item) => {
            const isUnlocked = item.isUnlocked;
            const progressPercent = Math.min(
              100,
              Math.max(0, (item.currentProgress / (item.requirement_value || 1)) * 100),
            );

            return (
              <Pressable
                key={item.id}
                style={[
                  styles.achievementRow,
                  {
                    backgroundColor: isLight ? '#F6F7FB' : 'rgba(255, 255, 255, 0.02)',
                    borderColor: isLight ? '#E2E6EF' : 'rgba(255, 255, 255, 0.05)',
                  },
                  isUnlocked &&
                    (isLight ? styles.achievementRowUnlockedLight : styles.achievementRowUnlocked),
                ]}
                onPress={() => router.push('/(app)/profile/achievements')}
              >
                <View
                  style={[
                    styles.iconBox,
                    isUnlocked ? styles.iconBoxUnlocked : styles.iconBoxLocked,
                    isLight && !isUnlocked && { backgroundColor: '#F1F5F9' },
                  ]}
                >
                  {isUnlocked ? (
                    <Award color={isLight ? '#7138D4' : '#A855F7'} size={18} />
                  ) : (
                    <Lock color={isLight ? '#78869A' : 'rgba(255,255,255,0.3)'} size={16} />
                  )}
                </View>

                <View style={styles.infoCol}>
                  <View style={styles.titleRow}>
                    <Text
                      numberOfLines={1}
                      style={[styles.achievementName, { color: colors.text.primary }]}
                    >
                      {item.name}
                    </Text>
                    {isUnlocked ? (
                      <View style={styles.unlockedTag}>
                        <CheckCircle2 color={isLight ? '#15803D' : '#4ADE80'} size={12} />
                        <Text style={[styles.unlockedTagText, isLight && { color: '#15803D' }]}>
                          {t('common.unlocked', 'UNLOCKED').toUpperCase()}
                        </Text>
                      </View>
                    ) : (
                      <View style={styles.rewardTag}>
                        <Zap color={isLight ? '#D97706' : '#FBBF24'} size={11} />
                        <Text style={[styles.rewardTagText, isLight && { color: '#D97706' }]}>
                          +{item.xp_reward} {t('profile.xp', 'XP')}
                        </Text>
                      </View>
                    )}
                  </View>

                  <Text
                    numberOfLines={1}
                    style={[styles.description, { color: colors.text.secondary }]}
                  >
                    {item.description}
                  </Text>

                  {!isUnlocked && (
                    <View style={styles.progressArea}>
                      <View
                        style={[
                          styles.progressTrack,
                          {
                            backgroundColor: isLight ? '#E2E6EF' : 'rgba(255, 255, 255, 0.08)',
                          },
                        ]}
                      >
                        <View
                          style={[
                            styles.progressFill,
                            {
                              width: `${progressPercent}%`,
                              backgroundColor: isLight ? '#7138D4' : '#A855F7',
                            },
                          ]}
                        />
                      </View>
                      <Text
                        style={[
                          styles.progressText,
                          { color: isLight ? '#78869A' : colors.text.muted },
                        ]}
                      >
                        {item.currentProgress} / {item.requirement_value}
                      </Text>
                    </View>
                  )}
                </View>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 11,
    letterSpacing: 1.2,
  },
  countBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: 'rgba(168, 85, 247, 0.15)',
  },
  countBadgeLight: {
    backgroundColor: '#EDE9FE',
  },
  countBadgeText: {
    fontFamily: fontFamily.mono.semiBold,
    fontSize: 10,
    color: '#C084FC',
  },
  countBadgeTextLight: {
    color: '#7138D4',
  },
  viewAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  viewAllText: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 11,
    color: '#A78BFA',
    letterSpacing: 0.8,
  },
  list: {
    gap: 8,
  },
  achievementRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    padding: 10,
    gap: 12,
  },
  achievementRowUnlocked: {
    backgroundColor: 'rgba(168, 85, 247, 0.04)',
    borderColor: 'rgba(168, 85, 247, 0.2)',
  },
  achievementRowUnlockedLight: {
    backgroundColor: 'rgba(113, 56, 212, 0.04)',
    borderColor: 'rgba(113, 56, 212, 0.2)',
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  iconBoxUnlocked: {
    backgroundColor: 'rgba(168, 85, 247, 0.15)',
  },
  iconBoxLocked: {
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },
  infoCol: {
    flex: 1,
    gap: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  achievementName: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 13,
    flex: 1,
    marginRight: 6,
  },
  unlockedTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  unlockedTagText: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 9,
    color: '#4ADE80',
    letterSpacing: 0.5,
  },
  rewardTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  rewardTagText: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 10,
    color: '#FBBF24',
  },
  description: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 11,
  },
  progressArea: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  progressTrack: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#A855F7',
    borderRadius: 2,
  },
  progressText: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 9,
  },
  emptyWrap: {
    paddingVertical: 12,
    alignItems: 'center',
  },
  emptyText: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 12,
  },
});
