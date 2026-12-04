import React, { useState, useMemo } from 'react';
import {
  StyleSheet,
  View,
  Text,
  FlatList,
  ActivityIndicator,
  RefreshControl,
  Pressable,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Award, AlertCircle, RefreshCw } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { fontFamily, useTheme } from '@/theme';
import { useAchievements, type MergedAchievement } from '@/hooks/useAchievementQueries';
import { AchievementsHeader } from '../components/AchievementsHeader';
import { AchievementsHeroCard } from '../components/AchievementsHeroCard';
import {
  AchievementFilterTabs,
  type AchievementFilterType,
} from '../components/AchievementFilterTabs';
import { AchievementCard } from '../components/AchievementCard';
import { AchievementsComingSoonCard } from '../components/AchievementsComingSoonCard';

export function AchievementsScreen() {
  const { isLight } = useTheme();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { data: achievements = [], isLoading, isError, isRefetching, refetch } = useAchievements();
  const [selectedFilter, setSelectedFilter] = useState<AchievementFilterType>('all');

  // Filter achievements based on selected tab
  const filteredAchievements = useMemo(() => {
    return achievements.filter((item) => {
      // Past completed streak milestones only appear in 'completed' to preserve
      // the single active updated milestone card in 'all' and 'in_progress'
      if (item.isSupersededMilestone && selectedFilter !== 'completed') {
        return false;
      }

      const isCompleted = item.isUnlocked;
      const isInProgress = !item.isUnlocked && item.currentProgress > 0;
      const isLocked = !item.isUnlocked && item.currentProgress === 0;

      switch (selectedFilter) {
        case 'in_progress':
          return isInProgress;
        case 'completed':
          return isCompleted;
        case 'locked':
          return isLocked;
        case 'all':
        default:
          return true;
      }
    });
  }, [achievements, selectedFilter]);

  const renderItem = ({ item }: { item: MergedAchievement }) => {
    return <AchievementCard achievement={item} />;
  };

  const renderHeader = () => {
    return (
      <View style={styles.headerContainer}>
        <AchievementsHeroCard />
        <AchievementFilterTabs selectedFilter={selectedFilter} onSelectFilter={setSelectedFilter} />
      </View>
    );
  };

  const renderFooter = () => {
    return (
      <View style={{ paddingBottom: insets.bottom + 20 }}>
        <AchievementsComingSoonCard />
      </View>
    );
  };

  const renderEmpty = () => {
    if (isLoading) return null;

    return (
      <View style={styles.emptyContainer}>
        <View
          style={[
            styles.emptyIconCircle,
            isLight && { backgroundColor: '#FFFFFF', borderColor: '#E2E6EF' },
          ]}
        >
          <Award color="#6B7280" size={32} />
        </View>
        <Text style={[styles.emptyTitle, isLight && { color: '#172033' }]}>
          {t('achievementsSection.noAchievements', 'No achievements found')}
        </Text>
        <Text style={[styles.emptySubtitle, isLight && { color: '#536174' }]}>
          {t('achievementsSection.noAchievementsSub', 'No achievements match this filter.')}
        </Text>
      </View>
    );
  };

  return (
    <View
      style={[
        styles.container,
        isLight && { backgroundColor: '#F6F7FB' },
        { paddingTop: insets.top },
      ]}
    >
      {/* Fixed Navigation Header */}
      <AchievementsHeader />

      {/* Main List / States */}
      {isLoading && achievements.length === 0 ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator color="#A855F7" size="large" />
        </View>
      ) : isError && achievements.length === 0 ? (
        <View style={styles.errorContainer}>
          <View style={styles.errorIconCircle}>
            <AlertCircle color="#EF4444" size={32} />
          </View>
          <Text style={styles.errorTitle}>{t('common.error', 'Unable to load achievements')}</Text>
          <Text style={styles.errorSubtitle}>
            {t('common.tryAgainSub', 'Please check your connection and try again.')}
          </Text>
          <Pressable
            style={({ pressed }) => [styles.retryButton, pressed && styles.pressed]}
            onPress={() => refetch()}
          >
            <RefreshCw color="#FFFFFF" size={16} />
            <Text style={styles.retryButtonText}>{t('common.retry', 'Try Again')}</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          ListEmptyComponent={renderEmpty}
          ListFooterComponent={renderFooter}
          ListHeaderComponent={renderHeader}
          contentContainerStyle={styles.listContent}
          data={filteredAchievements}
          keyExtractor={(item) => item.id}
          refreshControl={
            <RefreshControl
              colors={['#A855F7']}
              progressBackgroundColor="#0E0D1E"
              refreshing={isRefetching}
              tintColor="#A855F7"
              onRefresh={refetch}
            />
          }
          renderItem={renderItem}
          showsVerticalScrollIndicator={false}
        />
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
  errorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  errorIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderColor: 'rgba(239, 68, 68, 0.3)',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  errorTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontFamily: fontFamily.inter.bold,
    marginBottom: 6,
    textAlign: 'center',
  },
  errorSubtitle: {
    color: '#94A3B8',
    fontSize: 13,
    fontFamily: fontFamily.inter.regular,
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 18,
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#8B5CF6',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 20,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: fontFamily.inter.bold,
  },
  pressed: {
    opacity: 0.8,
  },
  listContent: {
    paddingHorizontal: 18,
  },
  headerContainer: {
    marginBottom: 4,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    paddingHorizontal: 20,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#111122',
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontFamily: fontFamily.inter.bold,
    marginBottom: 4,
  },
  emptySubtitle: {
    color: '#6B7280',
    fontSize: 13,
    fontFamily: fontFamily.inter.regular,
    textAlign: 'center',
  },
});
