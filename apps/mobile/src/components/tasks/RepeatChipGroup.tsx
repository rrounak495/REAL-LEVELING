/**
 * RepeatChipGroup.tsx — REPEAT Section Chip Group
 *
 * Once | Daily | Select Date (vector calendar icon)
 * Single selection. Default: Once.
 */
import React, { memo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { TaskChip } from './TaskChip';
import { colors, fontFamily, spacing, useTheme } from '@theme';
import { formatShortDateLabel, isValidDateKey } from '@/utils/dateKey';

export type RepeatOption = 'once' | 'daily' | 'date';

interface RepeatChipGroupProps {
  selected: RepeatOption;
  scheduledDate?: string | undefined;
  onSelect: (option: RepeatOption) => void;
  onDateChipPress: () => void;
}

export const RepeatChipGroup = memo(function RepeatChipGroup({
  selected,
  scheduledDate,
  onSelect,
  onDateChipPress,
}: RepeatChipGroupProps) {
  const { isLight } = useTheme();

  const isDateSelected = selected === 'date' && isValidDateKey(scheduledDate);
  const dateChipLabel = isDateSelected ? formatShortDateLabel(scheduledDate) : 'Select Date';

  const iconColor = isDateSelected ? '#FFFFFF' : isLight ? '#5B21B6' : colors.purple[300];

  return (
    <View style={styles.container}>
      <Text style={[styles.sectionLabel, isLight && { color: '#536174' }]}>REPEAT</Text>
      <View style={styles.chipRow}>
        <TaskChip
          isSelected={selected === 'once'}
          label="Once"
          style={styles.chip}
          onPress={() => onSelect('once')}
        />
        <TaskChip
          isSelected={selected === 'daily'}
          label="Daily"
          style={styles.chip}
          onPress={() => onSelect('daily')}
        />
        <TaskChip
          adjustsFontSizeToFit
          outlineAccent
          isSelected={selected === 'date'}
          label={dateChipLabel}
          leftIcon={<Ionicons color={iconColor} name="calendar-outline" size={15} />}
          minimumFontScale={0.8}
          style={styles.dateChip}
          onPress={onDateChipPress}
        />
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
  chip: {
    flex: 1,
  },
  dateChip: {
    flex: 1.3,
  },
});
