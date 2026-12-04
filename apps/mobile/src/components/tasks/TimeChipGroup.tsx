/**
 * TimeChipGroup.tsx — WHEN Section Chip Group
 *
 * Morning | Afternoon | Evening (3 equal-width pills filling full row width)
 * Custom time lives inside REMINDER TYPE -> Notification.
 */
import React, { memo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { TaskChip } from './TaskChip';
import { colors, fontFamily, spacing, useTheme } from '@theme';

export type TimeSlot = 'morning' | 'afternoon' | 'evening' | 'custom';

interface TimeChipGroupProps {
  selected: TimeSlot;
  onSelect: (slot: TimeSlot) => void;
}

export const TimeChipGroup = memo(function TimeChipGroup({
  selected,
  onSelect,
}: TimeChipGroupProps) {
  const { isLight } = useTheme();

  const slots: { key: TimeSlot; label: string }[] = [
    { key: 'morning', label: 'Morning' },
    { key: 'afternoon', label: 'Afternoon' },
    { key: 'evening', label: 'Evening' },
  ];

  return (
    <View style={styles.container}>
      <Text style={[styles.sectionLabel, isLight && { color: '#536174' }]}>WHEN</Text>
      <View style={styles.chipRow}>
        {slots.map((slot) => (
          <TaskChip
            key={slot.key}
            isSelected={selected === slot.key}
            label={slot.label}
            style={styles.slotChip}
            onPress={() => onSelect(slot.key)}
          />
        ))}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
  },
  sectionLabel: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 11,
    color: colors.text.muted,
    textTransform: 'uppercase',
    letterSpacing: 1.5,
    marginBottom: spacing.componentXs + 2,
  },
  chipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  slotChip: {
    flex: 1,
  },
});
