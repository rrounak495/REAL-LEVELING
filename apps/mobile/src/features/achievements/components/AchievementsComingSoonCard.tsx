import React from 'react';
import { StyleSheet, View, Text } from 'react-native';
import { Lock } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { fontFamily, useTheme } from '@/theme';
import { JourneyMountainIllustration } from '@/features/profile/components/JourneyMountainIllustration';

export function AchievementsComingSoonCard() {
  const { t } = useTranslation();
  const { isLight } = useTheme();

  return (
    <View
      style={[
        styles.container,
        isLight && {
          backgroundColor: '#FFFFFF',
          borderColor: '#E2E6EF',
          shadowColor: 'rgba(0,0,0,0.05)',
        },
      ]}
    >
      {/* Mountain Illustration on Right Background */}
      <JourneyMountainIllustration height={80} width={150} />

      {/* Content Row */}
      <View style={styles.contentRow}>
        {/* Left Circular Lock Icon */}
        <View
          style={[
            styles.lockCircle,
            isLight && { backgroundColor: '#FAF5FF', borderColor: '#E9D5FF' },
          ]}
        >
          <Lock color="#C084FC" size={22} />
        </View>

        {/* Text Content */}
        <View style={styles.textContainer}>
          <Text style={[styles.title, isLight && { color: '#172033' }]}>
            {t('achievementsSection.moreComingSoon', 'More Achievements Coming Soon')}
          </Text>
          <Text style={[styles.subtitle, isLight && { color: '#536174' }]}>
            {t(
              'achievementsSection.moreComingSoonSub',
              'Stay consistent. New challenges await you!',
            )}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#0D0C1D',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.22)',
    padding: 16,
    position: 'relative',
    overflow: 'hidden',
    marginTop: 6,
    marginBottom: 28,
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 2,
  },
  lockCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#1C1635',
    borderWidth: 1.5,
    borderColor: 'rgba(168, 85, 247, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  textContainer: {
    flex: 1,
    paddingRight: 60, // Ensure text does not collide with mountain peak
  },
  title: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontFamily: fontFamily.inter.bold,
    marginBottom: 3,
  },
  subtitle: {
    color: '#94A3B8',
    fontSize: 12,
    fontFamily: fontFamily.inter.regular,
    lineHeight: 16,
  },
});
