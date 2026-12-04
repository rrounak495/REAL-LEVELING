/**
 * src/features/profile/components/RpgStatsCard.tsx
 *
 * Premium RPG Character Statistics Card.
 * System Progression Card (Best Streak, Lifetime XP).
 */
import React from 'react';
import { StyleSheet, View, Text } from 'react-native';
import { Flame, Trophy } from 'lucide-react-native';
import { useTheme, fontFamily } from '@theme';
import { useProfileQueries } from '@/hooks/useProfileQueries';
import { useTranslation } from 'react-i18next';
import { usePhysicalPerformance } from '@/features/fitness/hooks/usePhysicalPerformance';

export function RpgStatsCard() {
  const { colors, isLight } = useTheme();
  const { t } = useTranslation();
  const { profileData } = useProfileQueries();
  const stats = profileData?.stats;

  // Keep verified background pedometer & activity tracking active without rendering the UI card.
  usePhysicalPerformance();

  const cardStyle = {
    backgroundColor: isLight ? '#FFFFFF' : '#13111C',
    borderColor: isLight ? '#E2E6EF' : 'rgba(255, 255, 255, 0.08)',
  };

  const statBoxStyle = {
    backgroundColor: isLight ? '#F6F7FB' : 'rgba(255, 255, 255, 0.02)',
    borderColor: isLight ? '#E2E6EF' : 'rgba(255, 255, 255, 0.06)',
  };

  return (
    <View style={styles.root}>
      {/* ── Section 2: System Progression Card ────────────────────── */}
      <View style={[styles.container, cardStyle]}>
        <View style={styles.groupHeader}>
          <Text
            adjustsFontSizeToFit
            minimumFontScale={0.8}
            numberOfLines={1}
            style={[styles.groupTitle, { color: isLight ? '#536174' : '#8F90A6' }]}
          >
            {t('profile.systemProgression', 'SYSTEM PROGRESSION')}
          </Text>
          <Text
            adjustsFontSizeToFit
            minimumFontScale={0.8}
            numberOfLines={1}
            style={styles.groupSubtitle}
          >
            {t('profile.lifetimeMetrics', 'LIFETIME METRICS')}
          </Text>
        </View>

        <View style={styles.grid}>
          <View style={styles.gridRow}>
            {/* Best Streak */}
            <View style={[styles.statBox, statBoxStyle]}>
              <View
                style={[
                  styles.iconWrap,
                  {
                    backgroundColor: 'rgba(251, 146, 60, 0.12)',
                    borderColor: 'rgba(251, 146, 60, 0.25)',
                  },
                ]}
              >
                <Flame color="#FB923C" size={16} />
              </View>
              <View style={styles.statContent}>
                <Text
                  adjustsFontSizeToFit
                  minimumFontScale={0.8}
                  numberOfLines={1}
                  style={[styles.statValue, { color: colors.text.primary }]}
                >
                  {stats?.longestStreak ?? 0}d
                </Text>
                <Text
                  adjustsFontSizeToFit
                  minimumFontScale={0.75}
                  numberOfLines={1}
                  style={[styles.statLabel, { color: colors.text.primary }]}
                >
                  {t('profile.bestStreak', 'Best Streak')}
                </Text>
                <Text
                  adjustsFontSizeToFit
                  minimumFontScale={0.75}
                  numberOfLines={1}
                  style={[styles.statSub, { color: isLight ? '#536174' : '#8F90A6' }]}
                >
                  {t('profile.bestStreakSub', 'Consecutive')}
                </Text>
              </View>
            </View>

            {/* Lifetime XP */}
            <View style={[styles.statBox, statBoxStyle]}>
              <View
                style={[
                  styles.iconWrap,
                  {
                    backgroundColor: 'rgba(251, 191, 36, 0.12)',
                    borderColor: 'rgba(251, 191, 36, 0.25)',
                  },
                ]}
              >
                <Trophy color="#FBBF24" size={16} />
              </View>
              <View style={styles.statContent}>
                <Text
                  adjustsFontSizeToFit
                  minimumFontScale={0.8}
                  numberOfLines={1}
                  style={[styles.statValue, { color: colors.text.primary }]}
                >
                  {(stats?.totalXpEarned ?? 0) > 9999
                    ? `${((stats?.totalXpEarned ?? 0) / 1000).toFixed(1)}K`
                    : (stats?.totalXpEarned ?? 0).toLocaleString()}
                </Text>
                <Text
                  adjustsFontSizeToFit
                  minimumFontScale={0.75}
                  numberOfLines={1}
                  style={[styles.statLabel, { color: colors.text.primary }]}
                >
                  {t('profile.lifetimeXp', 'Lifetime XP')}
                </Text>
                <Text
                  adjustsFontSizeToFit
                  minimumFontScale={0.75}
                  numberOfLines={1}
                  style={[styles.statSub, { color: isLight ? '#536174' : '#8F90A6' }]}
                >
                  {t('profile.lifetimeXpSub', 'Earned Total')}
                </Text>
              </View>
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: 16,
  },
  container: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  groupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  groupTitle: {
    flexShrink: 1,
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 10,
    letterSpacing: 0.8,
  },
  groupSubtitle: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 8.5,
    color: '#A78BFA',
    letterSpacing: 0.4,
  },
  grid: {
    gap: 10,
  },
  gridRow: {
    flexDirection: 'row',
    gap: 10,
  },
  statBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 9,
    gap: 7,
  },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  statContent: {
    flex: 1,
    justifyContent: 'center',
  },
  statValue: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 17,
    lineHeight: 19,
  },
  statLabel: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 11.5,
    marginTop: 1,
  },
  statSub: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 8.5,
    marginTop: 1,
  },
});
