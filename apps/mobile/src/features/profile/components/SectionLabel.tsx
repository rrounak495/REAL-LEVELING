import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme, fontFamily } from '@theme';

interface SectionLabelProps {
  label: string;
  tintColor?: string;
}

export function SectionLabel({ label, tintColor }: SectionLabelProps) {
  const { colors, isLight } = useTheme();

  // In Light Mode, map light pastels to high-contrast rich colors
  let activeTextColor = tintColor || (isLight ? colors.text.secondary : colors.text.muted);
  if (isLight) {
    if (tintColor === '#A78BFA' || tintColor === 'rgba(167, 139, 250, 0.3)') {
      activeTextColor = '#7138D4';
    } else if (tintColor === '#60A5FA' || tintColor === 'rgba(96, 165, 250, 0.3)') {
      activeTextColor = '#2563EB';
    } else if (tintColor === '#4ADE80' || tintColor === 'rgba(74, 222, 128, 0.3)') {
      activeTextColor = '#15803D';
    }
  }

  const activeLineColor = isLight ? '#E2E6EF' : tintColor || 'rgba(255, 255, 255, 0.08)';

  return (
    <View style={styles.container}>
      <Text
        style={[
          styles.text,
          {
            color: activeTextColor,
            opacity: isLight ? 1 : 0.9,
          },
        ]}
      >
        {label}
      </Text>
      <View
        style={[
          styles.line,
          {
            backgroundColor: activeLineColor,
            opacity: isLight ? 1 : tintColor ? 0.3 : 1,
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 0,
    marginBottom: 16,
  },
  text: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 11,
    letterSpacing: 2.5,
    textTransform: 'uppercase',
    flexShrink: 0,
  },
  line: {
    flex: 1,
    height: 1,
  },
});
