import React, { memo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '@theme';

interface ProgressHeaderProps {
  subtitle?: string | undefined;
}

export const ProgressHeader = memo(function ProgressHeader({ subtitle }: ProgressHeaderProps) {
  const { isLight } = useTheme();
  return (
    <View style={styles.container}>
      <Text accessibilityRole="header" style={[styles.title, isLight && { color: '#78869A' }]}>
        TODAY'S PROGRESS
      </Text>
      {subtitle && (
        <Text style={[styles.subtitle, isLight && { color: '#536174' }]}>{subtitle}</Text>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: 16, // reduced from 24
  },
  title: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 11,
    color: '#9CA3C8', // text.secondary
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  subtitle: {
    fontFamily: 'JetBrainsMono_400Regular',
    fontSize: 10,
    color: '#4B5280', // text.muted
  },
});
