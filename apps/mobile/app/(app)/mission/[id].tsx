import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';
import { useDashboardStore } from '@/store';
import { colors, fontFamily, spacing } from '@theme';

export default function MissionDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { missionBoardData } = useDashboardStore();
  const mission = missionBoardData?.missions.find((m) => m.id === id);

  if (!mission) {
    return (
      <ScreenContainer>
        <View style={styles.center}>
          <Text style={styles.errorText}>Mission Data Corrupted.</Text>
          <Button style={{ marginTop: 24 }} variant="outline" onPress={() => router.back()}>
            RETURN TO BOARD
          </Button>
        </View>
      </ScreenContainer>
    );
  }

  const isCompleted = mission.status === 'completed';

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.header}>
          <Text style={styles.badge}>MISSION DETAILS</Text>
          <Text style={styles.title}>{mission.title}</Text>
          <Text style={styles.description}>{mission.description}</Text>
        </View>

        <GlassCard padding={24} style={styles.card}>
          <View style={styles.rewardRow}>
            <Text style={styles.rewardLabel}>REWARD</Text>
            <Text style={styles.rewardValue}>+{mission.reward.xp} XP</Text>
          </View>
          <View style={styles.rewardRow}>
            <Text style={styles.rewardLabel}>EST. TIME</Text>
            <Text style={styles.rewardValue}>{mission.estimatedTimeMinutes || '--'} MIN</Text>
          </View>
        </GlassCard>

        <View style={styles.footer}>
          {!isCompleted ? (
            <Button
              size="lg"
              style={{ backgroundColor: colors.purple[600], borderColor: colors.purple[500] }}
              variant="primary"
              onPress={() => router.push('/workout/session')}
            >
              START MISSION
            </Button>
          ) : (
            <Button
              disabled
              size="lg"
              style={{ opacity: 0.5 }}
              variant="outline"
              onPress={() => {}}
            >
              MISSION CLEARED
            </Button>
          )}
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  errorText: { fontFamily: fontFamily.mono.regular, color: colors.semantic.danger, fontSize: 14 },
  scroll: { padding: spacing.screenHorizontal, paddingTop: 40 },
  header: { marginBottom: 32 },
  badge: {
    fontFamily: fontFamily.mono.semiBold,
    color: colors.purple[400],
    fontSize: 12,
    letterSpacing: 2,
    marginBottom: 12,
  },
  title: {
    fontFamily: fontFamily.rajdhani.bold,
    color: colors.text.primary,
    fontSize: 32,
    marginBottom: 12,
  },
  description: {
    fontFamily: fontFamily.inter.regular,
    color: colors.text.secondary,
    fontSize: 16,
    lineHeight: 24,
  },
  card: { marginBottom: 32 },
  rewardRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  rewardLabel: { fontFamily: fontFamily.mono.semiBold, color: colors.text.muted, fontSize: 12 },
  rewardValue: { fontFamily: fontFamily.mono.semiBold, color: colors.text.gold, fontSize: 14 },
  footer: { marginTop: 24 },
});
