import React from 'react';
import { View, Text, StyleSheet, Modal, Pressable, ActivityIndicator } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path, Circle } from 'react-native-svg';
import * as Haptics from 'expo-haptics';

import type { LeaderboardUser } from '@/db/repositories/supabase/ProgressionRepository';
import { useTheme } from '@theme';

export interface UnfriendConfirmationModalProps {
  visible: boolean;
  friend: LeaderboardUser | null;
  isLoading?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

function UserMinusIcon({ size = 26, color = '#EF4444' }: { size?: number; color?: string }) {
  return (
    <Svg height={size} viewBox="0 0 24 24" width={size}>
      <Path
        d="M 16 21 V 19 C 16 16.79 14.21 15 12 15 H 5 C 2.79 15 1 16.79 1 19 V 21"
        fill="none"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
      />
      <Circle
        cx="8.5"
        cy="7"
        fill="none"
        r="4"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
      />
      <Path
        d="M 18 11 H 23"
        fill="none"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2.5"
      />
    </Svg>
  );
}

export function UnfriendConfirmationModal({
  visible,
  friend,
  isLoading = false,
  onCancel,
  onConfirm,
}: UnfriendConfirmationModalProps) {
  const { isLight } = useTheme();
  if (!visible || !friend) return null;

  return (
    <Modal transparent animationType="fade" visible={visible} onRequestClose={onCancel}>
      <Pressable style={styles.backdrop} onPress={onCancel}>
        <Pressable
          style={[
            styles.modalCard,
            isLight && {
              backgroundColor: '#FFFFFF',
              borderColor: '#E2E6EF',
              shadowColor: 'rgba(0,0,0,0.08)',
            },
          ]}
          onPress={(e) => e.stopPropagation()}
        >
          {/* Top Warning Icon Box */}
          <View style={styles.iconCircle}>
            <UserMinusIcon color="#EF4444" size={28} />
          </View>

          {/* Title */}
          <Text style={[styles.title, isLight && { color: '#172033' }]}>Remove Friend?</Text>

          {/* Description */}
          <Text style={[styles.description, isLight && { color: '#536174' }]}>
            Are you sure you want to remove{' '}
            <Text style={[styles.highlightName, isLight && { color: '#172033' }]}>
              {friend.username}
            </Text>{' '}
            from your friends list? They will no longer appear on your Friends Leaderboard.
          </Text>

          {/* Actions Row */}
          <View style={styles.actionRow}>
            {/* Cancel Button */}
            <Pressable
              accessibilityLabel="Cancel remove friend"
              accessibilityRole="button"
              disabled={isLoading}
              style={[
                styles.cancelBtn,
                isLight && { backgroundColor: '#F1F5F9', borderColor: '#E2E6EF' },
              ]}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                onCancel();
              }}
            >
              <Text style={[styles.cancelBtnText, isLight && { color: '#536174' }]}>Cancel</Text>
            </Pressable>

            {/* Confirm Unfriend Button */}
            <Pressable
              accessibilityLabel={`Confirm removing ${friend.username}`}
              accessibilityRole="button"
              disabled={isLoading}
              style={styles.confirmBtnContainer}
              onPress={() => {
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
                onConfirm();
              }}
            >
              <LinearGradient
                colors={['#DC2626', '#EF4444']}
                end={{ x: 1, y: 0.5 }}
                start={{ x: 0, y: 0.5 }}
                style={styles.confirmBtnGradient}
              >
                {isLoading ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.confirmBtnText}>Unfriend</Text>
                )}
              </LinearGradient>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(5, 3, 11, 0.78)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  modalCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#0F0822',
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: 'rgba(168, 85, 247, 0.4)',
    padding: 22,
    alignItems: 'center',
    shadowColor: '#A855F7',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.45,
    shadowRadius: 18,
    elevation: 10,
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: 0.3,
    marginBottom: 8,
    textAlign: 'center',
  },
  description: {
    color: '#9CA3AF',
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: 20,
  },
  highlightName: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  cancelBtn: {
    flex: 1,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(30, 20, 50, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.25)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancelBtnText: {
    color: '#9CA3AF',
    fontSize: 14,
    fontWeight: '600',
  },
  confirmBtnContainer: {
    flex: 1,
    height: 44,
    borderRadius: 22,
    overflow: 'hidden',
    shadowColor: '#EF4444',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 4,
  },
  confirmBtnGradient: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  confirmBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
});
