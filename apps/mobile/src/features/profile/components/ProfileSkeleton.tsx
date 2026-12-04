/* eslint-disable react-hooks/immutability */
/* eslint-disable react-hooks/immutability */
/**
 * src/features/profile/components/ProfileSkeleton.tsx
 *
 * Polished skeleton placeholder for the Profile screen.
 * Replicates the exact layout of the Hero card, Stats grid, and Navigation items.
 */
import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  Easing,
} from 'react-native-reanimated';

export function ProfileSkeleton() {
  const shimmer = useSharedValue(0.3);

  useEffect(() => {
    shimmer.value = withRepeat(
      withTiming(0.7, { duration: 1000, easing: Easing.inOut(Easing.ease) }),
      -1,
      true,
    );
  }, [shimmer]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: shimmer.value,
  }));

  return (
    <View style={styles.container}>
      {/* Header Skeleton */}
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <Animated.View style={[styles.accentLine, animatedStyle]} />
          <View style={styles.headerTextGroup}>
            <Animated.View style={[styles.titleSkeleton, animatedStyle]} />
            <Animated.View style={[styles.subtitleSkeleton, animatedStyle]} />
          </View>
        </View>
        <Animated.View style={[styles.settingsBtnSkeleton, animatedStyle]} />
      </View>

      {/* Hero Card Skeleton */}
      <View style={styles.heroCard}>
        <View style={styles.heroTop}>
          <Animated.View style={[styles.avatarCircle, animatedStyle]} />
          <View style={styles.heroInfo}>
            <Animated.View style={[styles.nameSkeleton, animatedStyle]} />
            <Animated.View style={[styles.titleBadgeSkeleton, animatedStyle]} />
            <Animated.View style={[styles.levelSkeleton, animatedStyle]} />
            <Animated.View style={[styles.xpBarSkeleton, animatedStyle]} />
          </View>
        </View>
        <View style={styles.heroStatsRow}>
          {[1, 2, 3, 4].map((i) => (
            <Animated.View key={i} style={[styles.statBoxSkeleton, animatedStyle]} />
          ))}
        </View>
        <Animated.View style={[styles.rankStripSkeleton, animatedStyle]} />
      </View>

      {/* Stats Section Skeleton */}
      <View style={styles.sectionHeader}>
        <Animated.View style={[styles.sectionLabelSkeleton, animatedStyle]} />
      </View>
      <View style={styles.statsCardSkeleton}>
        <View style={styles.statsGrid}>
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Animated.View key={i} style={[styles.gridStatSkeleton, animatedStyle]} />
          ))}
        </View>
      </View>

      {/* Menu Cards Skeleton */}
      <View style={styles.sectionHeader}>
        <Animated.View style={[styles.sectionLabelSkeleton, animatedStyle]} />
      </View>
      <View style={styles.menuStack}>
        {[1, 2, 3].map((i) => (
          <Animated.View key={i} style={[styles.menuItemSkeleton, animatedStyle]} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingTop: 8,
    gap: 24,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  accentLine: {
    width: 3,
    height: 28,
    backgroundColor: '#8B5CF6',
    borderRadius: 2,
    marginRight: 12,
  },
  headerTextGroup: {
    gap: 4,
  },
  titleSkeleton: {
    width: 100,
    height: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 4,
  },
  subtitleSkeleton: {
    width: 140,
    height: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderRadius: 3,
  },
  settingsBtnSkeleton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  heroCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    padding: 16,
    gap: 16,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  avatarCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(147, 51, 234, 0.15)',
    borderWidth: 2,
    borderColor: 'rgba(147, 51, 234, 0.3)',
  },
  heroInfo: {
    flex: 1,
    gap: 6,
  },
  nameSkeleton: {
    width: '60%',
    height: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 4,
  },
  titleBadgeSkeleton: {
    width: '40%',
    height: 12,
    backgroundColor: 'rgba(251, 191, 36, 0.15)',
    borderRadius: 4,
  },
  levelSkeleton: {
    width: '50%',
    height: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 4,
  },
  xpBarSkeleton: {
    width: '100%',
    height: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 2,
    marginTop: 4,
  },
  heroStatsRow: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
    borderRadius: 12,
    padding: 12,
    gap: 8,
  },
  statBoxSkeleton: {
    flex: 1,
    height: 36,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderRadius: 6,
  },
  rankStripSkeleton: {
    height: 52,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderRadius: 12,
  },
  sectionHeader: {
    marginBottom: -12,
  },
  sectionLabelSkeleton: {
    width: 110,
    height: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 3,
  },
  statsCardSkeleton: {
    backgroundColor: '#13111C',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: 16,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 16,
  },
  gridStatSkeleton: {
    width: '33.33%',
    height: 54,
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderRadius: 8,
  },
  menuStack: {
    gap: 12,
  },
  menuItemSkeleton: {
    height: 76,
    backgroundColor: '#13111C',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
});
