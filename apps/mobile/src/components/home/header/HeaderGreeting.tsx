import React, { memo } from 'react';
import { View, Text } from 'react-native';
import { AnimatedXPBar } from '@/components/ui/AnimatedXPBar';
import { getXpRequiredForNextLevel } from '@/store/progression.store';
import { useTheme } from '@theme';

interface HeaderGreetingProps {
  greeting?: string | undefined;
  hunterName?: string | undefined;
  hunterLevel?: number | undefined;
  currentXp?: number | undefined;
  xpRequiredForNext?: number | undefined;
}

export const HeaderGreeting = memo(function HeaderGreeting({
  // eslint-disable-next-line unused-imports/no-unused-vars
  greeting: _greeting = 'Good Morning',
  hunterName = 'LEVELER',
  hunterLevel = 1,
  currentXp = 0,
  xpRequiredForNext = 1000,
}: HeaderGreetingProps) {
  const { isLight } = useTheme();
  const currentLevelMinXp = hunterLevel > 1 ? getXpRequiredForNextLevel(hunterLevel - 1) : 0;
  const xpIntoLevel = Math.max(0, currentXp - currentLevelMinXp);
  const xpRequiredForLevel = Math.max(1, xpRequiredForNext - currentLevelMinXp);

  return (
    <View className="flex-1 justify-center gap-y-0.5 pr-3">
      {/* Line 2 — Leveler Name (Visible in both Light and Dark themes) */}
      <Text
        accessibilityRole="header"
        className="font-rajdhani text-heading-md tracking-wide"
        ellipsizeMode="tail"
        numberOfLines={1}
        style={{ color: isLight ? '#172033' : '#F4F4FF' }}
      >
        {hunterName}
      </Text>

      {/* Line 3 — Leveler Level & XP */}
      <View className="flex-row items-center gap-x-2 mt-0">
        <Text
          className="font-exo-2 text-body-xs tracking-wider uppercase"
          numberOfLines={1}
          style={{ color: isLight ? '#7138D4' : '#A855F7', fontWeight: '700' }}
        >
          Level {hunterLevel}
        </Text>
        <View className="flex-1 max-w-[100px]">
          <AnimatedXPBar currentXP={xpIntoLevel} height={4} requiredXP={xpRequiredForLevel} />
        </View>
      </View>
    </View>
  );
});
