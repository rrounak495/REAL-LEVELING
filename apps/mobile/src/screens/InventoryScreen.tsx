import React from 'react';
import { StyleSheet, View, ScrollView, RefreshControl, ActivityIndicator } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme';
import { useInventoryRewards } from '@/hooks/useInventoryRewards';
import { InventoryHeader } from '@/features/inventory/components/InventoryHeader';
import { CurrencyBalanceBar } from '@/features/progression/components/CurrencyBalanceBar';
import { InventoryHeroBanner } from '@/features/inventory/components/InventoryHeroBanner';
import { InventoryLevelProgressCard } from '@/features/inventory/components/InventoryLevelProgressCard';
import { InventoryRankBatchesSection } from '@/features/inventory/components/InventoryRankBatchesSection';
import { InventoryMilestoneProgressCard } from '@/features/inventory/components/InventoryMilestoneProgressCard';
import { InventoryFooterPill } from '@/features/inventory/components/InventoryFooterPill';

export function InventoryScreen() {
  const insets = useSafeAreaInsets();
  const { isLight } = useTheme();
  const {
    currentLevel,
    isLoading,
    isRefetching,
    refetch,
    rankMilestones,
    totalRankDiamondsEarned,
    maxRankDiamonds,
    isLoadingRankMilestones,
    claimRankMilestone,
    claimingRankCode,
  } = useInventoryRewards();

  return (
    <View
      style={[
        styles.container,
        { paddingTop: insets.top },
        isLight && { backgroundColor: '#F6F7FB' },
      ]}
    >
      {/* 1. Header (Back, Title, Subtitle, Settings) */}
      <InventoryHeader />

      {isLoading && !currentLevel ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator color="#A855F7" size="large" />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 24 }]}
          refreshControl={
            <RefreshControl
              colors={['#A855F7']}
              progressBackgroundColor={isLight ? '#FFFFFF' : '#0E0D1E'}
              refreshing={isRefetching}
              tintColor="#A855F7"
              onRefresh={refetch}
            />
          }
          showsVerticalScrollIndicator={false}
        >
          {/* Currency Balance Bar (Coins & Diamonds) */}
          <View style={styles.balanceRow}>
            <CurrencyBalanceBar />
          </View>

          {/* 2. Mystery Gifts Hero Banner */}
          <InventoryHeroBanner />

          {/* 3. Current Rank & Batch Card */}
          <InventoryLevelProgressCard currentLevel={currentLevel} />

          {/* 4. Rank Batches Section (R1–R8) */}
          <InventoryRankBatchesSection
            claimingRankCode={claimingRankCode}
            isLoadingStatus={isLoadingRankMilestones}
            maxRankDiamonds={maxRankDiamonds}
            rankMilestones={rankMilestones}
            totalRankDiamondsEarned={totalRankDiamondsEarned}
            onClaimRankReward={claimRankMilestone}
          />

          {/* 5. Reward Progress Callout Card */}
          <InventoryMilestoneProgressCard currentLevel={currentLevel} />

          {/* 6. Motivational Bottom Pill */}
          <InventoryFooterPill />
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#070714',
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 4,
  },
  balanceRow: {
    alignItems: 'flex-end',
    marginBottom: 10,
    marginTop: 2,
  },
});
