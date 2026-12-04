import React from 'react';
import { StyleSheet, View, Text, Pressable } from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import { useTheme, fontFamily } from '@theme';

const CARD_RADIUS = 16;
const ICON_SIZE = 48;
const ICON_RADIUS = 12;

export interface MenuItemProps {
  icon: React.ReactNode;
  iconBgColor: string;
  iconBorderColor: string;
  title: string;
  subtitle: string;
  onPress?: () => void;
}

export function MenuItem({ icon, iconBgColor, title, subtitle, onPress }: MenuItemProps) {
  const { colors, isLight } = useTheme();

  return (
    <Pressable style={({ pressed }) => [pressed && styles.pressed]} onPress={onPress}>
      <View
        style={[
          styles.card,
          {
            backgroundColor: isLight ? '#FFFFFF' : '#13111C',
            borderColor: isLight ? '#E2E6EF' : 'rgba(255, 255, 255, 0.08)',
          },
        ]}
      >
        <View
          style={[
            styles.iconBox,
            {
              backgroundColor: iconBgColor,
            },
          ]}
        >
          {icon}
        </View>

        <View style={styles.textBox}>
          <Text numberOfLines={1} style={[styles.title, { color: colors.text.primary }]}>
            {title}
          </Text>
          <Text numberOfLines={1} style={[styles.subtitle, { color: colors.text.secondary }]}>
            {subtitle}
          </Text>
        </View>

        <View style={styles.chevronBox}>
          <ChevronRight color={isLight ? '#78869A' : 'rgba(255, 255, 255, 0.3)'} size={18} />
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: CARD_RADIUS,
    borderWidth: 1,
    height: 80,
  },
  pressed: {
    opacity: 0.65,
    transform: [{ scale: 0.98 }],
  },
  iconBox: {
    width: ICON_SIZE,
    height: ICON_SIZE,
    borderRadius: ICON_RADIUS,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
    flexShrink: 0,
  },
  textBox: {
    flex: 1,
    justifyContent: 'center',
  },
  title: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 15,
    letterSpacing: 0.2,
    lineHeight: 20,
    marginBottom: 2,
  },
  subtitle: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 12,
  },
  chevronBox: {
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
  },
});
