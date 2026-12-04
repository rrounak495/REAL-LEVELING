import React, { memo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '@theme';

interface ProgressFooterProps {
  summary?: string | undefined;
}

export const ProgressFooter = memo(function ProgressFooter({ summary }: ProgressFooterProps) {
  const { isLight } = useTheme();
  if (!summary) return null;

  return (
    <View style={styles.container}>
      <Text
        ellipsizeMode="tail"
        numberOfLines={1}
        style={[styles.text, isLight && { color: '#536174' }]}
      >
        {summary}
      </Text>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    marginTop: 16, // reduced from 28
  },
  text: {
    fontFamily: 'Inter_400Regular',
    fontSize: 13,
    color: '#6B7280', // text.muted
    fontStyle: 'italic',
    textAlign: 'center',
  },
});
