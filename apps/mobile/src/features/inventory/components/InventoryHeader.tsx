import React from 'react';
import { StyleSheet, View, Text, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import { ChevronLeft, Settings } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import * as Haptics from 'expo-haptics';
import { fontFamily, useTheme } from '@/theme';

interface InventoryHeaderProps {
  onSettingsPress?: () => void;
}

export function InventoryHeader({ onSettingsPress }: InventoryHeaderProps) {
  const router = useRouter();
  const { t } = useTranslation();
  const { isLight } = useTheme();

  const handleBack = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.back();
  };

  const handleSettings = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (onSettingsPress) {
      onSettingsPress();
    } else {
      router.push('/(app)/profile/appearance');
    }
  };

  return (
    <View style={styles.container}>
      <Pressable
        accessibilityLabel="Go back"
        accessibilityRole="button"
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
        onPress={handleBack}
      >
        <ChevronLeft color={isLight ? '#172033' : '#FFFFFF'} size={24} />
      </Pressable>

      <View style={styles.titleWrapper}>
        <Text style={[styles.title, isLight && { color: '#172033' }]}>
          {t('inventorySection.title', 'Inventory')}
        </Text>
        <Text style={[styles.subtitle, isLight && { color: '#536174' }]}>
          {t('inventorySection.subtitle', 'Rewards for Your Journey')}
        </Text>
      </View>

      <Pressable
        accessibilityLabel="Settings"
        accessibilityRole="button"
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        style={({ pressed }) => [
          styles.settingsButton,
          isLight && { backgroundColor: '#FFFFFF', borderColor: '#E2E6EF' },
          pressed && styles.pressed,
        ]}
        onPress={handleSettings}
      >
        <Settings color={isLight ? '#536174' : '#FFFFFF'} size={19} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 14,
    width: '100%',
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingsButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#141328',
    borderWidth: 1.5,
    borderColor: 'rgba(192, 132, 252, 0.42)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.75,
    transform: [{ scale: 0.95 }],
  },
  titleWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: '#FFFFFF',
    fontSize: 20,
    fontFamily: fontFamily.inter.bold,
    letterSpacing: 0.3,
  },
  subtitle: {
    color: '#94A3B8',
    fontSize: 12,
    fontFamily: fontFamily.inter.regular,
    marginTop: 2,
  },
});
