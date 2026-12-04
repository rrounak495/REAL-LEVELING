import React from 'react';
import { StyleSheet, View } from 'react-native';
import { type MilestoneRewardItem, type UserMilestoneGrant } from '@/hooks/useInventoryRewards';
import { InventoryRewardCard } from './InventoryRewardCard';

interface InventoryRewardGridProps {
  items: MilestoneRewardItem[];
  milestoneGrant?: UserMilestoneGrant | null | undefined;
  currentLevel: number;
  onClaim?: (() => void) | undefined;
  isClaiming?: boolean | undefined;
}

export function InventoryRewardGrid({
  items,
  milestoneGrant,
  currentLevel,
  onClaim,
  isClaiming,
}: InventoryRewardGridProps) {
  // Chunk items into rows of 3
  const rows: MilestoneRewardItem[][] = [];
  for (let i = 0; i < items.length; i += 3) {
    rows.push(items.slice(i, i + 3));
  }

  return (
    <View style={styles.gridContainer}>
      {rows.map((row, rowIndex) => (
        <View key={`row-${rowIndex}`} style={styles.row}>
          {row.map((item) => (
            <InventoryRewardCard
              key={item.id}
              currentLevel={currentLevel}
              isClaiming={isClaiming}
              item={item}
              milestoneGrant={milestoneGrant}
              onClaim={onClaim}
            />
          ))}
          {/* Fill empty spots in last row if not multiple of 3 */}
          {row.length < 3 &&
            Array.from({ length: 3 - row.length }).map((_, idx) => (
              <View key={`empty-${idx}`} style={styles.emptyCell} />
            ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  gridContainer: {
    gap: 10,
    marginBottom: 16,
  },
  row: {
    flexDirection: 'row',
    gap: 8,
    width: '100%',
  },
  emptyCell: {
    flex: 1,
  },
});
