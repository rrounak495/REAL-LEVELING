/**
 * TaskChip.tsx — Premium Selectable Chip
 *
 * Uses native RN Pressable + inner styled View (never passing a style function
 * to Pressable, which NativeWind v4 / css-interop strips on Android release builds).
 */
import React, { memo, useState, type ReactNode } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { colors, fontFamily, radius, useTheme } from '@theme';

interface TaskChipProps {
  label: string;
  isSelected: boolean;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  leftIcon?: ReactNode;
  outlineAccent?: boolean;
  adjustsFontSizeToFit?: boolean;
  minimumFontScale?: number;
}

export const TaskChip = memo(function TaskChip({
  label,
  isSelected,
  onPress,
  style,
  textStyle,
  leftIcon,
  outlineAccent = false,
  adjustsFontSizeToFit = true,
  minimumFontScale = 0.85,
}: TaskChipProps) {
  const { isLight } = useTheme();
  const [isPressed, setIsPressed] = useState(false);

  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="radio"
      accessibilityState={{ selected: isSelected }}
      hitSlop={4}
      style={style}
      onPress={onPress}
      onPressIn={() => setIsPressed(true)}
      onPressOut={() => setIsPressed(false)}
    >
      <View
        pointerEvents="none"
        style={[
          styles.chip,
          isLight && { backgroundColor: '#F1F5F9', borderColor: '#E2E6EF' },
          outlineAccent && !isSelected && styles.chipOutlineAccent,
          outlineAccent &&
            !isSelected &&
            isLight && { backgroundColor: '#F8F5FF', borderColor: '#7138D4' },
          isSelected && styles.chipSelected,
          isSelected && isLight && { backgroundColor: '#7138D4', borderColor: '#7138D4' },
          isPressed && styles.chipPressed,
        ]}
      >
        {leftIcon ? <View style={styles.iconWrap}>{leftIcon}</View> : null}
        <Text
          adjustsFontSizeToFit={adjustsFontSizeToFit}
          minimumFontScale={minimumFontScale}
          numberOfLines={1}
          style={[
            styles.chipText,
            isLight && !isSelected && { color: '#536174' },
            outlineAccent && !isSelected && styles.chipTextOutlineAccent,
            outlineAccent && !isSelected && isLight && { color: '#5B21B6' },
            isSelected && styles.chipTextSelected,
            textStyle,
          ]}
        >
          {label}
        </Text>
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    paddingHorizontal: 10,
    paddingVertical: 9,
    minHeight: 40,
    borderRadius: radius.pill,
    backgroundColor: colors.bg.elevated,
    borderWidth: 1,
    borderColor: 'rgba(139, 60, 247, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  chipOutlineAccent: {
    borderWidth: 1.25,
    borderColor: colors.purple[400],
  },
  chipSelected: {
    backgroundColor: colors.purple[500],
    borderColor: colors.purple[400],
    shadowColor: colors.purple[500],
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.45,
    shadowRadius: 8,
    elevation: 6,
  },
  chipPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.97 }],
  },
  iconWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 13,
    color: colors.text.secondary,
    letterSpacing: 0.2,
  },
  chipTextOutlineAccent: {
    color: '#FFFFFF',
  },
  chipTextSelected: {
    color: '#FFFFFF',
    fontFamily: fontFamily.inter.bold,
  },
});
