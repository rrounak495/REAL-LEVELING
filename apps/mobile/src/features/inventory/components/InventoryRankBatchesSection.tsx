import React from 'react';
import { StyleSheet, View, Text, Pressable, ActivityIndicator } from 'react-native';
import { Gift, Lock, CheckCircle2, Sparkles } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { fontFamily, useTheme } from '@/theme';
import { RankEngine } from '@/features/progression/engines/RankEngine';
import { RankBadge } from '@/features/leaderboard/components/RankBadge';
import { RANK_BATCHES } from '@/features/inventory/constants/batchDefinitions';
import type {
  RankMilestoneRewardItem,
  RankMilestoneRewardStatus,
} from '@/db/repositories/supabase/ProgressionRepository';

interface InventoryRankBatchesSectionProps {
  rankMilestones?: RankMilestoneRewardItem[];
  totalRankDiamondsEarned?: number;
  maxRankDiamonds?: number;
  isLoadingStatus?: boolean;
  claimingRankCode?: string | null;
  onClaimRankReward?: (rankCode: string) => void;
}

export function InventoryRankBatchesSection({
  rankMilestones = [],
  totalRankDiamondsEarned = 0,
  maxRankDiamonds = 40,
  isLoadingStatus = false,
  claimingRankCode = null,
  onClaimRankReward,
}: InventoryRankBatchesSectionProps) {
  const { t } = useTranslation();
  const { isLight } = useTheme();

  const statusMap = React.useMemo(() => {
    const map = new Map<string, RankMilestoneRewardItem>();
    for (const item of rankMilestones) {
      map.set(item.rank_code, item);
    }
    return map;
  }, [rankMilestones]);

  return (
    <View style={styles.container}>
      {/* 1. Section Header with Gift Icon & Authoritative Diamond Counter */}
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <View
            style={[
              styles.giftIconContainer,
              isLight && { backgroundColor: '#EDE9FE', borderColor: '#E2E6EF' },
            ]}
          >
            <Gift color={isLight ? '#7138D4' : '#C084FC'} size={17} />
          </View>
          <Text style={[styles.sectionTitle, isLight && { color: '#172033' }]}>
            {t('inventorySection.rankBatchesTitle', 'Rank Batches')}
          </Text>
        </View>

        <View
          style={[
            styles.totalDiamondsPill,
            isLight && { backgroundColor: '#FAF5FF', borderColor: '#E9D5FF' },
          ]}
        >
          <Text style={styles.diamondEmoji}>💎</Text>
          <Text style={[styles.totalDiamondsText, isLight && { color: '#7E22CE' }]}>
            {isLoadingStatus && rankMilestones.length === 0
              ? `— / ${maxRankDiamonds}`
              : `${totalRankDiamondsEarned} / ${maxRankDiamonds}`}
          </Text>
        </View>
      </View>

      <Text style={[styles.sectionSubtitle, isLight && { color: '#536174' }]}>
        {t(
          'inventorySection.rankBatchesDiamondsSubtitle',
          'Earn 5 Diamonds automatically for each Rank milestone unlocked from R1 Starter through R8 Legend (up to 40 Diamonds).',
        )}
      </Text>

      {/* 2. List of All 8 Canonical Rank Batches */}
      <View style={styles.batchList}>
        {RANK_BATCHES.map((batch, index) => {
          const rankTier = RankEngine.getRankByCode(batch.code);
          const isLast = index === RANK_BATCHES.length - 1;
          const backendEntry = statusMap.get(batch.code);
          const status: RankMilestoneRewardStatus | 'loading' = backendEntry
            ? backendEntry.status
            : isLoadingStatus
              ? 'loading'
              : 'locked';
          const diamondReward = backendEntry?.diamond_reward ?? batch.diamondReward;
          const isClaimingThis = claimingRankCode === batch.code;

          return (
            <View key={batch.code}>
              <View
                style={[
                  styles.batchRow,
                  isLight && {
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E2E6EF',
                    shadowColor: 'rgba(0,0,0,0.04)',
                  },
                ]}
              >
                {/* Left: Crest Badge + Code + Title + 5 Diamonds label */}
                <View style={styles.leftInfo}>
                  <RankBadge
                    layout="badge-only"
                    rank={rankTier}
                    size="md"
                    tierTint={batch.badgeBorder}
                  />
                  <View style={styles.titleBlock}>
                    <View style={styles.titleLine}>
                      <Text style={[styles.rankCode, isLight && { color: '#172033' }]}>
                        {batch.code}
                      </Text>
                      <Text style={[styles.rankTitle, { color: batch.color }]}>{batch.title}</Text>
                    </View>
                    <Text style={[styles.rewardAmountText, isLight && { color: '#7E22CE' }]}>
                      💎 {diamondReward} Diamonds
                    </Text>
                  </View>
                </View>

                {/* Right: Level Range + Real Backend Reward Status */}
                <View style={styles.rightInfo}>
                  <Text style={[styles.levelRangeText, { color: batch.color }]}>
                    {batch.levelRangeLabel}
                  </Text>

                  {status === 'loading' ? (
                    <View style={styles.statusPillNeutral}>
                      <ActivityIndicator color="#94A3B8" size="small" />
                    </View>
                  ) : status === 'claimed' ? (
                    <View
                      style={[
                        styles.statusPillClaimed,
                        isLight && { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' },
                      ]}
                    >
                      <CheckCircle2 color={isLight ? '#059669' : '#34D399'} size={12} />
                      <Text style={[styles.statusTextClaimed, isLight && { color: '#047857' }]}>
                        {t('inventorySection.rewardClaimed', 'Reward Claimed')}
                      </Text>
                    </View>
                  ) : status === 'unlocked' ? (
                    <Pressable
                      accessibilityLabel={`Claim ${diamondReward} Diamonds for ${batch.code} ${batch.title}`}
                      accessibilityRole="button"
                      disabled={isClaimingThis || !onClaimRankReward}
                      style={({ pressed }) => [
                        styles.statusPillUnlocked,
                        pressed && styles.statusPillPressed,
                      ]}
                      onPress={() => onClaimRankReward?.(batch.code)}
                    >
                      {isClaimingThis ? (
                        <ActivityIndicator color="#FFFFFF" size="small" />
                      ) : (
                        <>
                          <Sparkles color="#F0ABFC" size={12} />
                          <Text style={styles.statusTextUnlocked}>
                            {t('inventorySection.unlocked', 'Unlocked')}
                          </Text>
                        </>
                      )}
                    </Pressable>
                  ) : (
                    <View
                      style={[
                        styles.statusPillLocked,
                        isLight && { backgroundColor: '#F1F5F9', borderColor: '#CBD5E1' },
                      ]}
                    >
                      <Lock color={isLight ? '#64748B' : '#94A3B8'} size={11} />
                      <Text style={[styles.statusTextLocked, isLight && { color: '#64748B' }]}>
                        {t('inventorySection.locked', 'Locked')}
                      </Text>
                    </View>
                  )}
                </View>
              </View>

              {/* Row Separator */}
              {!isLast && (
                <View style={[styles.rowDivider, isLight && { backgroundColor: '#E2E6EF' }]} />
              )}
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  giftIconContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#2E1065',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  sectionTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontFamily: fontFamily.inter.bold,
  },
  totalDiamondsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(217, 70, 239, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(217, 70, 239, 0.35)',
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 4,
    gap: 4,
  },
  diamondEmoji: {
    fontSize: 12,
  },
  totalDiamondsText: {
    color: '#F0ABFC',
    fontSize: 12,
    fontFamily: fontFamily.mono.semiBold,
  },
  sectionSubtitle: {
    color: '#94A3B8',
    fontSize: 12,
    fontFamily: fontFamily.inter.regular,
    lineHeight: 16,
    marginBottom: 12,
  },
  batchList: {
    width: '100%',
  },
  batchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  leftInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  titleBlock: {
    marginLeft: 12,
    justifyContent: 'center',
    flexShrink: 1,
  },
  titleLine: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rankCode: {
    color: '#FFFFFF',
    fontSize: 17,
    fontFamily: fontFamily.inter.bold,
    marginRight: 7,
  },
  rankTitle: {
    fontSize: 15.5,
    fontFamily: fontFamily.inter.bold,
  },
  rewardAmountText: {
    color: '#F0ABFC',
    fontSize: 12,
    fontFamily: fontFamily.inter.semiBold,
    marginTop: 2,
  },
  rightInfo: {
    alignItems: 'flex-end',
    justifyContent: 'center',
    marginLeft: 8,
  },
  levelRangeText: {
    fontSize: 13.5,
    fontFamily: fontFamily.inter.bold,
    marginBottom: 4,
  },
  statusPillNeutral: {
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  statusPillClaimed: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(52, 211, 153, 0.35)',
    borderRadius: 12,
    paddingHorizontal: 9,
    paddingVertical: 3.5,
  },
  statusTextClaimed: {
    color: '#34D399',
    fontSize: 11,
    fontFamily: fontFamily.inter.semiBold,
  },
  statusPillUnlocked: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(217, 70, 239, 0.22)',
    borderWidth: 1,
    borderColor: 'rgba(217, 70, 239, 0.6)',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 3.5,
  },
  statusPillPressed: {
    opacity: 0.75,
  },
  statusTextUnlocked: {
    color: '#F5D0FE',
    fontSize: 11,
    fontFamily: fontFamily.inter.bold,
  },
  statusPillLocked: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(148, 163, 184, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.2)',
    borderRadius: 12,
    paddingHorizontal: 9,
    paddingVertical: 3.5,
  },
  statusTextLocked: {
    color: '#94A3B8',
    fontSize: 11,
    fontFamily: fontFamily.inter.semiBold,
  },
  rowDivider: {
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
});
