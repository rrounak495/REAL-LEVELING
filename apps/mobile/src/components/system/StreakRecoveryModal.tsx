import React from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity } from 'react-native';
import { useDashboardStore } from '@/store';

export function StreakRecoveryModal() {
  const { streakState, recoverStreak, forfeitStreak } = useDashboardStore();

  const isPending = streakState?.status === 'RECOVERY_PENDING';
  const missedDays = streakState?.missed_days || 1;
  const available = streakState?.availableRecoveries || 0;
  const currentStreak = streakState?.currentDailyStreak || streakState?.current_streak || 1;

  if (!isPending) return null;

  return (
    <Modal transparent animationType="fade" visible={isPending}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <Text style={styles.title}>Streak at Risk!</Text>
          <Text style={styles.description}>
            You missed {missedDays} {missedDays === 1 ? 'day' : 'days'}. Your {currentStreak}-day
            streak is about to break.
          </Text>
          <Text style={styles.subtext}>
            You have {available} free {available === 1 ? 'recovery' : 'recoveries'} available.
          </Text>

          <View style={styles.actions}>
            {available > 0 ? (
              <TouchableOpacity style={styles.primaryButton} onPress={recoverStreak}>
                <Text style={styles.primaryText}>Use Recovery</Text>
              </TouchableOpacity>
            ) : (
              <Text style={styles.subtext}>No recoveries left. Your streak will break.</Text>
            )}

            <TouchableOpacity style={styles.secondaryButton} onPress={forfeitStreak}>
              <Text style={styles.secondaryText}>Let it Break</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  card: {
    backgroundColor: '#1C1C21', // surface.main
    borderRadius: 16,
    padding: 24,
    width: '100%',
    borderWidth: 1,
    borderColor: '#2A2A35',
  },
  title: {
    color: '#FF3B30', // error or warning
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 12,
    textAlign: 'center',
  },
  description: {
    color: '#E0E0E0',
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 8,
  },
  subtext: {
    color: '#8E8E93',
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 24,
  },
  actions: {
    gap: 12,
  },
  primaryButton: {
    backgroundColor: '#0A84FF', // active neon
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  primaryText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  secondaryButton: {
    backgroundColor: 'transparent',
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#3A3A45',
  },
  secondaryText: {
    color: '#8E8E93',
    fontSize: 16,
  },
});
