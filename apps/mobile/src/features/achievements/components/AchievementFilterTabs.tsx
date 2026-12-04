import React from 'react';
import { StyleSheet, View, Text, Pressable, ScrollView } from 'react-native';
import { Award, Clock, CheckCircle2, Lock } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import * as Haptics from 'expo-haptics';
import { fontFamily, useTheme } from '@/theme';

export type AchievementFilterType = 'all' | 'in_progress' | 'completed' | 'locked';

interface AchievementFilterTabsProps {
  selectedFilter: AchievementFilterType;
  onSelectFilter: (filter: AchievementFilterType) => void;
  counts?: {
    all: number;
    inProgress: number;
    completed: number;
    locked: number;
  };
}

function renderTabIcon(id: AchievementFilterType, color: string) {
  switch (id) {
    case 'all':
      return <Award color={color} size={14} />;
    case 'in_progress':
      return <Clock color={color} size={14} />;
    case 'completed':
      return <CheckCircle2 color={color} size={14} />;
    case 'locked':
      return <Lock color={color} size={14} />;
  }
}

export function AchievementFilterTabs({
  selectedFilter,
  onSelectFilter,
}: AchievementFilterTabsProps) {
  const { t } = useTranslation();
  const { isLight } = useTheme();

  const tabs: {
    id: AchievementFilterType;
    label: string;
  }[] = [
    {
      id: 'all',
      label: t('achievementsSection.filterAll', 'All'),
    },
    {
      id: 'in_progress',
      label: t('achievementsSection.filterInProgress', 'In Progress'),
    },
    {
      id: 'completed',
      label: t('achievementsSection.filterCompleted', 'Completed'),
    },
    {
      id: 'locked',
      label: t('achievementsSection.filterLocked', 'Locked'),
    },
  ];

  const handlePress = (id: AchievementFilterType) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onSelectFilter(id);
  };

  return (
    <View style={styles.container}>
      <ScrollView
        horizontal
        contentContainerStyle={styles.scrollContent}
        showsHorizontalScrollIndicator={false}
      >
        {tabs.map((tab) => {
          const isSelected = selectedFilter === tab.id;
          const activeColor = isSelected ? '#FFFFFF' : isLight ? '#536174' : '#94A3B8';

          return (
            <Pressable
              key={tab.id}
              accessibilityRole="tab"
              accessibilityState={{ selected: isSelected }}
              style={({ pressed }) => [
                styles.tabPill,
                isSelected
                  ? styles.tabPillActive
                  : [
                      styles.tabPillInactive,
                      isLight && { backgroundColor: '#E2E6EF', borderColor: '#CBD5E1' },
                    ],
                isSelected && isLight && { backgroundColor: '#7138D4', borderColor: '#7138D4' },
                pressed && styles.pressed,
              ]}
              onPress={() => handlePress(tab.id)}
            >
              {renderTabIcon(tab.id, activeColor)}
              <Text
                style={[
                  styles.tabLabel,
                  isSelected
                    ? styles.tabLabelActive
                    : [styles.tabLabelInactive, isLight && { color: '#536174' }],
                ]}
              >
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginVertical: 14,
  },
  scrollContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  tabPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: 16,
    borderRadius: 22,
    borderWidth: 1,
  },
  tabPillActive: {
    backgroundColor: 'rgba(139, 92, 246, 0.22)',
    borderColor: '#8B5CF6',
  },
  tabPillInactive: {
    backgroundColor: '#0E0E1B',
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  tabLabel: {
    fontSize: 13,
    fontFamily: fontFamily.inter.regular,
  },
  tabLabelActive: {
    color: '#FFFFFF',
    fontFamily: fontFamily.inter.bold,
  },
  tabLabelInactive: {
    color: '#94A3B8',
    fontFamily: fontFamily.inter.regular,
  },
  pressed: {
    opacity: 0.8,
  },
});
