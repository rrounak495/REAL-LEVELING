import React from 'react';
import { StyleSheet, View, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import { fontFamily, useTheme } from '@/theme';
import { RankEngine } from '@/features/progression/engines/RankEngine';
import { RankBadge } from '@/features/leaderboard/components/RankBadge';
import {
  getBatchForLevel,
  getNextBatchForLevel,
} from '@/features/inventory/constants/batchDefinitions';

interface InventoryLevelProgressCardProps {
  currentLevel: number;
}

export function InventoryLevelProgressCard({ currentLevel }: InventoryLevelProgressCardProps) {
  const { t } = useTranslation();
  const { isLight } = useTheme();

  const currentTier = RankEngine.getRankByLevel(currentLevel);
  const currentBatch = getBatchForLevel(currentLevel);
  const nextBatch = getNextBatchForLevel(currentLevel);

  // Calculate progress within current batch
  let progressPercent = 100;
  let levelText = `Level ${currentLevel}`;

  if (currentBatch.maxLevel !== null) {
    const rangeSpan = currentBatch.maxLevel - currentBatch.minLevel + 1;
    const completedInBatch = Math.max(0, currentLevel - currentBatch.minLevel + 1);
    progressPercent = Math.min(100, Math.max(8, (completedInBatch / rangeSpan) * 100));
    levelText = `Level ${currentLevel} / ${currentBatch.maxLevel}`;
  } else {
    levelText = `Level ${currentLevel}+`;
  }

  return (
    <View
      style={[
        styles.container,
        isLight && {
          backgroundColor: '#FFFFFF',
          borderColor: '#E2E6EF',
          shadowColor: 'rgba(0,0,0,0.06)',
        },
      ]}
    >
      {/* 1. Left side: Your Rank & Batch */}
      <View style={styles.leftSection}>
        <Text style={[styles.sectionLabel, isLight && { color: '#78869A' }]}>
          {t('inventorySection.yourRankAndBatch', 'Your Rank & Batch')}
        </Text>

        <View style={styles.rankTitleRow}>
          <Text style={[styles.rankCode, isLight && { color: '#172033' }]}>
            {currentBatch.code}
          </Text>
          <Text style={[styles.rankName, { color: currentBatch.color }]}>{currentBatch.title}</Text>
        </View>

        <Text style={[styles.levelProgressText, isLight && { color: '#536174' }]}>{levelText}</Text>

        {/* Progress Bar */}
        <View style={[styles.progressTrack, isLight && { backgroundColor: '#E2E6EF' }]}>
          <View style={[styles.progressFill, { width: `${progressPercent}%` }]} />
        </View>
      </View>

      {/* 2. Thin Vertical Divider */}
      <View style={[styles.divider, isLight && { backgroundColor: '#E2E6EF' }]} />

      {/* 3. Center: Canonical Hexagonal Rank Crest */}
      <View style={styles.badgeSection}>
        <RankBadge
          layout="badge-only"
          rank={currentTier}
          size="md"
          tierTint={currentBatch.badgeBorder}
        />
      </View>

      {/* 4. Right side: Next Batch Unlock Information */}
      <View style={styles.rightSection}>
        {nextBatch ? (
          <>
            <Text
              numberOfLines={1}
              style={[styles.nextLevelTitle, isLight && { color: '#172033' }]}
            >
              {t('inventorySection.reachLevelNext', 'Reach Level {{level}}', {
                level: nextBatch.minLevel,
              })}
            </Text>
            <Text
              numberOfLines={1}
              style={[styles.nextBatchSubtitle, isLight && { color: '#7138D4' }]}
            >
              ({nextBatch.code} - {nextBatch.title})
            </Text>
            <Text numberOfLines={1} style={[styles.nextBatchDesc, isLight && { color: '#536174' }]}>
              {t('inventorySection.toUnlockNext', 'to unlock next')}
            </Text>
            <View style={styles.rewardsRow}>
              <Text
                numberOfLines={1}
                style={[styles.nextBatchDesc, isLight && { color: '#536174' }]}
              >
                {t('inventorySection.batchRewards', 'batch rewards.')}
              </Text>
              <View style={styles.redDot} />
            </View>
          </>
        ) : (
          <>
            <Text
              numberOfLines={1}
              style={[styles.nextLevelTitle, isLight && { color: '#172033' }]}
            >
              {t('inventorySection.maxRankReached', 'Max Rank Reached')}
            </Text>
            <Text numberOfLines={1} style={[styles.nextBatchSubtitle, { color: '#FBBF24' }]}>
              ({currentBatch.code} - {currentBatch.title})
            </Text>
            <Text numberOfLines={1} style={[styles.nextBatchDesc, isLight && { color: '#536174' }]}>
              {t('inventorySection.allBatchRewards', 'All batch rewards')}
            </Text>
            <Text numberOfLines={1} style={[styles.nextBatchDesc, isLight && { color: '#536174' }]}>
              {t('inventorySection.unlocked', 'unlocked.')}
            </Text>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#0E0C20',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(168, 85, 247, 0.25)',
    paddingVertical: 14,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  leftSection: {
    flex: 1.15,
    paddingRight: 6,
  },
  sectionLabel: {
    color: '#94A3B8',
    fontSize: 11.5,
    fontFamily: fontFamily.inter.regular,
    marginBottom: 3,
  },
  rankTitleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    marginBottom: 3,
  },
  rankCode: {
    color: '#FFFFFF',
    fontSize: 20,
    fontFamily: fontFamily.inter.bold,
  },
  rankName: {
    fontSize: 17,
    fontFamily: fontFamily.inter.bold,
  },
  levelProgressText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontFamily: fontFamily.inter.semiBold,
    marginBottom: 5,
  },
  progressTrack: {
    height: 5,
    backgroundColor: '#1E1A38',
    borderRadius: 3,
    overflow: 'hidden',
    width: '100%',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#A855F7',
    borderRadius: 3,
  },
  divider: {
    width: 1,
    height: 48,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    marginHorizontal: 8,
  },
  badgeSection: {
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  rightSection: {
    flex: 1.1,
    justifyContent: 'center',
  },
  nextLevelTitle: {
    color: '#FFFFFF',
    fontSize: 12,
    fontFamily: fontFamily.inter.bold,
    lineHeight: 16,
  },
  nextBatchSubtitle: {
    color: '#C084FC',
    fontSize: 11.5,
    fontFamily: fontFamily.inter.bold,
    lineHeight: 15,
    marginBottom: 2,
  },
  nextBatchDesc: {
    color: '#94A3B8',
    fontSize: 11,
    fontFamily: fontFamily.inter.regular,
    lineHeight: 14,
  },
  rewardsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  redDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#EF4444',
    marginLeft: 4,
  },
});
