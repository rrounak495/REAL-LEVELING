import React, { memo, useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { MissionCard } from './MissionCard';
import { resolveCompulsoryCategory, type CompulsoryCategoryType } from './missionCategories';
import { fontFamily } from '@/theme';
import type { Mission, MissionAction } from '@/types/mission.types';

const ORDERED_CATEGORIES: readonly CompulsoryCategoryType[] = [
  'FITNESS',
  'HYDRATION',
  'DEEP_WORK',
  'MINDFULNESS',
];

interface MissionListProps extends MissionAction {
  readonly missions: readonly Mission[];
}

export const MissionList = memo(function MissionList({ missions, ...actions }: MissionListProps) {
  // Deduplicate and enforce the strict 4-category structure:
  // 1. Fitness
  // 2. Hydration
  // 3. Deep Work
  // 4. Mindfulness & Recovery
  const displayMissions = useMemo(() => {
    if (!missions || missions.length === 0) return [];

    // Map each mission to its resolved compulsory category
    // If multiple missions exist for the same category, prioritize completed ones
    const categoryMap = new Map<CompulsoryCategoryType, Mission>();

    for (const mission of missions) {
      const category = resolveCompulsoryCategory(mission);
      const existing = categoryMap.get(category);

      if (!existing) {
        categoryMap.set(category, mission);
      } else if (existing.status !== 'completed' && mission.status === 'completed') {
        categoryMap.set(category, mission);
      }
    }

    // Return in deterministic O(N) 1 -> 2 -> 3 -> 4 order
    return ORDERED_CATEGORIES.map((cat) => categoryMap.get(cat)).filter(
      (m): m is Mission => m !== undefined,
    );
  }, [missions]);

  if (displayMissions.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyText}>Scanning for available quests...</Text>
      </View>
    );
  }

  return (
    <View style={styles.list}>
      {displayMissions.map((mission) => (
        <MissionCard key={mission.id} mission={mission} {...actions} />
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  list: {
    gap: 12, // Clean, balanced spacing between compulsory task cards
  },
  emptyContainer: {
    paddingVertical: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 14,
    color: '#6B7280',
    fontStyle: 'italic',
  },
});
