import React from 'react';
import { StyleSheet, View, Text, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import { ChevronLeft, Settings } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import * as Haptics from 'expo-haptics';
import { fontFamily, useTheme } from '@/theme';

interface AchievementsHeaderProps {
  onSettingsPress?: () => void;
}

export function AchievementsHeader({ onSettingsPress }: AchievementsHeaderProps) {
  const router = useRouter();
  const { isLight } = useTheme();
  const { t } = useTranslation();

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
        style={({ pressed }) => [
          styles.circleButton,
          isLight && { backgroundColor: '#FFFFFF', borderColor: '#E2E6EF' },
          pressed && styles.pressed,
        ]}
        onPress={handleBack}
      >
        <ChevronLeft color={isLight ? '#172033' : '#FFFFFF'} size={22} />
      </Pressable>

      <Text style={[styles.title, isLight && { color: '#172033' }]}>
        {t('achievementsSection.title', 'Achievements')}
      </Text>

      <Pressable
        accessibilityLabel="Settings"
        accessibilityRole="button"
        style={({ pressed }) => [styles.circleButton, pressed && styles.pressed]}
        onPress={handleSettings}
      >
        <Settings color={isLight ? '#172033' : '#FFFFFF'} size={20} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 16,
    width: '100%',
  },
  circleButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#121224',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.75,
    transform: [{ scale: 0.96 }],
  },
  title: {
    color: '#FFFFFF',
    fontSize: 20,
    fontFamily: fontFamily.inter.bold,
    letterSpacing: 0.3,
  },
});
