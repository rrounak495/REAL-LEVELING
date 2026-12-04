import React, { memo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '@theme';

interface GoalFooterProps {
  statusMessage?: string;
}

export const GoalFooter = memo(function GoalFooter({ statusMessage }: GoalFooterProps) {
  const { isLight } = useTheme();
  if (!statusMessage) return null;

  return (
    <View style={styles.container}>
      <Text numberOfLines={2} style={[styles.text, isLight && { color: '#536174' }]}>
        {statusMessage}
      </Text>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    marginTop: 12, // compact margin to maintain exact card height
  },
  text: {
    fontFamily: 'Inter_400Regular',
    fontSize: 12,
    color: '#6B7280', // text.muted
    fontStyle: 'italic',
    lineHeight: 18,
    textAlign: 'center', // Center it to ground the card visually
  },
});
