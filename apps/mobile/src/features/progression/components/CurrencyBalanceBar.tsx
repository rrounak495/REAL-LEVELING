import React from 'react';
import { StyleSheet, View, Text, Pressable, type StyleProp, type ViewStyle } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useProgressionStore } from '@/store/progression.store';
import { useTheme, fontFamily } from '@/theme';

interface CurrencyBalanceBarProps {
  style?: StyleProp<ViewStyle>;
  compact?: boolean;
  onPressCoins?: () => void;
  onPressDiamonds?: () => void;
}

export function CurrencyBalanceBar({
  style,
  compact = false,
  onPressCoins,
  onPressDiamonds,
}: CurrencyBalanceBarProps) {
  const { isLight } = useTheme();
  const { coins, diamonds, gems } = useProgressionStore();
  const displayDiamonds = diamonds ?? gems ?? 0;

  const handlePressCoins = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onPressCoins?.();
  };

  const handlePressDiamonds = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onPressDiamonds?.();
  };

  return (
    <View style={[styles.container, compact && styles.containerCompact, style]}>
      {/* Coins Chip */}
      <Pressable
        accessibilityLabel={`Coins: ${coins.toLocaleString()}`}
        accessibilityRole={onPressCoins ? 'button' : 'none'}
        disabled={!onPressCoins}
        style={({ pressed }) => [
          styles.chip,
          compact && styles.chipCompact,
          styles.coinsChip,
          isLight && styles.coinsChipLight,
          pressed && onPressCoins && styles.chipPressed,
        ]}
        onPress={handlePressCoins}
      >
        <Text style={[styles.currencyIcon, compact && styles.currencyIconCompact]}>🪙</Text>
        <Text
          style={[
            styles.amountText,
            compact && styles.amountTextCompact,
            styles.coinsText,
            isLight && styles.coinsTextLight,
          ]}
        >
          {coins.toLocaleString()}
        </Text>
      </Pressable>

      {/* Diamonds Chip */}
      <Pressable
        accessibilityLabel={`Diamonds: ${displayDiamonds.toLocaleString()}`}
        accessibilityRole={onPressDiamonds ? 'button' : 'none'}
        disabled={!onPressDiamonds}
        style={({ pressed }) => [
          styles.chip,
          compact && styles.chipCompact,
          styles.diamondsChip,
          isLight && styles.diamondsChipLight,
          pressed && onPressDiamonds && styles.chipPressed,
        ]}
        onPress={handlePressDiamonds}
      >
        <Text style={[styles.currencyIcon, compact && styles.currencyIconCompact]}>💎</Text>
        <Text
          style={[
            styles.amountText,
            compact && styles.amountTextCompact,
            styles.diamondsText,
            isLight && styles.diamondsTextLight,
          ]}
        >
          {displayDiamonds.toLocaleString()}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  containerCompact: {
    gap: 6,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 16,
    borderWidth: 1,
    backgroundColor: '#0F0E1E',
  },
  chipCompact: {
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 12,
  },
  chipPressed: {
    opacity: 0.7,
    transform: [{ scale: 0.96 }],
  },
  coinsChip: {
    borderColor: 'rgba(234, 179, 8, 0.35)',
    backgroundColor: 'rgba(234, 179, 8, 0.08)',
  },
  coinsChipLight: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
  },
  diamondsChip: {
    borderColor: 'rgba(217, 70, 239, 0.35)',
    backgroundColor: 'rgba(217, 70, 239, 0.08)',
  },
  diamondsChipLight: {
    backgroundColor: '#FAF5FF',
    borderColor: '#E9D5FF',
  },
  currencyIcon: {
    fontSize: 14,
    marginRight: 5,
  },
  currencyIconCompact: {
    fontSize: 12,
    marginRight: 4,
  },
  amountText: {
    fontSize: 13,
    fontFamily: fontFamily.mono.semiBold,
    letterSpacing: 0.5,
  },
  amountTextCompact: {
    fontSize: 11.5,
  },
  coinsText: {
    color: '#FACC15',
  },
  coinsTextLight: {
    color: '#B45309',
  },
  diamondsText: {
    color: '#F0ABFC',
  },
  diamondsTextLight: {
    color: '#7E22CE',
  },
});
