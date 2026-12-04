/* eslint-disable react-hooks/immutability */
/**
 * app/(onboarding)/discover.tsx — Step 4: Discover REAL LEVELING
 *
 * Visual match to the reference screenshot:
 * - Top ProgressStepper: STEP 4 OF 7 (currentStep={3}, totalSteps={7})
 * - Header: STEP 4 OF 7, Discover REAL LEVELING, subtitle, and description
 * - Four informational feature cards (non-clickable, no touchable/onPress):
 *   1. Real Leveling Challenges
 *   2. Your Own Customize Task
 *   3. XP & Levels
 *   4. Ranks & Global Leaderboard
 * - Bottom divider with sparkle accent and "More features unlock as you progress."
 * - Large purple CTA: "Let’s Level Up →" navigating to /(onboarding)/logistics (Step 5)
 */
import React from 'react';
import { StyleSheet, Text, View, ScrollView, Image, Pressable } from 'react-native';
import Animated, {
  FadeInDown,
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from 'react-native-reanimated';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import Svg, { Path } from 'react-native-svg';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { ProgressStepper } from '@/components/ui/ProgressStepper';
import { useOnboardingStore } from '@store';
import { fontFamily } from '@theme';
import { DISCOVER_BASE64_IMAGES } from '../../assets/onboarding/discoverImagesBase64';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface FeatureItem {
  id: string;
  image: { uri: string } | number;
  title: string;
  description: string;
}

const FEATURE_ITEMS: FeatureItem[] = [
  {
    id: 'challenges',
    image: { uri: DISCOVER_BASE64_IMAGES.challenges },
    title: 'Real Leveling\nChallenges',
    description: 'Complete real-life\nchallenges and grow.',
  },
  {
    id: 'customize_task',
    image: { uri: DISCOVER_BASE64_IMAGES.customize_task },
    title: 'Your Own\nCustomize Task',
    description: 'Create and track\nchallenges that fit you.',
  },
  {
    id: 'xp_levels',
    image: { uri: DISCOVER_BASE64_IMAGES.xp_levels },
    title: 'XP & Levels',
    description: 'Track your progress\nas you grow.',
  },
  {
    id: 'ranks_leaderboard',
    image: { uri: DISCOVER_BASE64_IMAGES.ranks_leaderboard },
    title: 'Ranks & Global\nLeaderboard',
    description: 'Climb from beginner\nto legend.',
  },
];

function SparkleStar({ color = '#C084FC', size = 16 }: { color?: string; size?: number }) {
  return (
    <Svg fill="none" height={size} viewBox="0 0 24 24" width={size}>
      <Path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z" fill={color} />
    </Svg>
  );
}

export default function DiscoverScreen() {
  const scale = useSharedValue(1);
  const opacity = useSharedValue(1);

  const animatedBtnStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  const handlePressIn = () => {
    scale.value = withSpring(0.97, { damping: 15, stiffness: 300 });
    opacity.value = 0.92;
  };

  const handlePressOut = () => {
    scale.value = withSpring(1, { damping: 15, stiffness: 300 });
    opacity.value = 1;
  };

  const handleLevelUp = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    useOnboardingStore.getState().setDiscoverCompleted(true);
    router.push('/(onboarding)/permissions');
  };

  return (
    <ScreenContainer edges={['top', 'left', 'right']} style={styles.screenOverride}>
      {/* Subtle Ambient Purple Atmosphere */}
      <LinearGradient
        colors={['rgba(124, 58, 237, 0.16)', 'rgba(76, 29, 149, 0.05)', 'transparent']}
        pointerEvents="none"
        style={styles.topAmbientGlow}
      />

      <ScrollView
        bounces={false}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        style={styles.scrollView}
      >
        {/* Top Progress Stepper */}
        <View style={styles.stepperWrapper}>
          <ProgressStepper currentStep={3} totalSteps={5} />
        </View>

        {/* Header Section */}
        <View style={styles.header}>
          <Text style={styles.step}>STEP 4 OF 5</Text>
          <Text style={styles.titleWhite}>Discover</Text>
          <Text style={styles.titleGradient}>REAL LEVELING</Text>
          <Text style={styles.subheading}>
            <Text style={styles.subheadingWhite}>Your real life. </Text>
            <Text style={styles.subheadingPurple}>Your next level.</Text>
          </Text>
          <Text style={styles.description}>
            Build habits, complete challenges, earn XP, and rise through the ranks.
          </Text>
        </View>

        {/* Informational Feature Cards (Strictly non-clickable) */}
        <View style={styles.cardsContainer}>
          {FEATURE_ITEMS.map((item, index) => (
            <Animated.View
              key={item.id}
              entering={FadeInDown.delay(index * 60).springify()}
              style={styles.cardWrapper}
            >
              <LinearGradient
                colors={['rgba(24, 18, 48, 0.88)', 'rgba(14, 10, 32, 0.94)']}
                end={{ x: 1, y: 1 }}
                start={{ x: 0, y: 0 }}
                style={styles.cardInner}
              >
                {/* Left Image Thumbnail */}
                <View style={styles.imageContainer}>
                  <Image
                    fadeDuration={0}
                    resizeMode="cover"
                    source={item.image}
                    style={styles.featureImage}
                  />
                </View>

                {/* Right Content */}
                <View style={styles.textContainer}>
                  <Text style={styles.cardTitle}>{item.title}</Text>
                  <Text style={styles.cardSubtitle}>{item.description}</Text>
                </View>
              </LinearGradient>
            </Animated.View>
          ))}
        </View>

        {/* Bottom Sparkle Divider */}
        <View style={styles.dividerRow}>
          <LinearGradient
            colors={['transparent', 'rgba(168, 85, 247, 0.6)']}
            end={{ x: 1, y: 0 }}
            start={{ x: 0, y: 0 }}
            style={styles.dividerLine}
          />
          <View style={styles.sparkleIcon}>
            <SparkleStar color="#C084FC" size={16} />
          </View>
          <LinearGradient
            colors={['rgba(168, 85, 247, 0.6)', 'transparent']}
            end={{ x: 1, y: 0 }}
            start={{ x: 0, y: 0 }}
            style={styles.dividerLine}
          />
        </View>

        {/* Bottom Unlock Note */}
        <Text style={styles.unlockNote}>More features unlock as you progress.</Text>

        {/* Bottom CTA Button */}
        <AnimatedPressable
          accessibilityLabel="Let's Level Up"
          accessibilityRole="button"
          style={[styles.ctaWrapper, animatedBtnStyle]}
          testID="discover-levelup-btn"
          onPress={handleLevelUp}
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
        >
          <LinearGradient
            colors={['#A855F7', '#7C3AED', '#6D28D9']}
            end={{ x: 1, y: 1 }}
            start={{ x: 0, y: 0 }}
            style={styles.ctaGradient}
          >
            <Text style={styles.ctaText}>Let’s Level Up →</Text>
          </LinearGradient>
        </AnimatedPressable>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  screenOverride: {
    backgroundColor: '#070512',
  },
  topAmbientGlow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 240,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 22,
    paddingTop: 14,
    paddingBottom: 28,
  },
  stepperWrapper: {
    alignItems: 'center',
    marginBottom: 14,
  },
  header: {
    marginBottom: 16,
  },
  step: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 11,
    color: '#C084FC',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  titleWhite: {
    fontFamily: fontFamily.exo2.bold,
    fontSize: 34,
    color: '#FFFFFF',
    lineHeight: 38,
    letterSpacing: 0.2,
  },
  titleGradient: {
    fontFamily: fontFamily.exo2.bold,
    fontSize: 34,
    color: '#C084FC',
    lineHeight: 40,
    letterSpacing: 0.5,
    textShadowColor: 'rgba(192, 132, 252, 0.75)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 16,
    marginBottom: 6,
  },
  subheading: {
    marginBottom: 6,
  },
  subheadingWhite: {
    fontFamily: fontFamily.exo2.bold,
    fontSize: 16.5,
    color: '#FFFFFF',
  },
  subheadingPurple: {
    fontFamily: fontFamily.exo2.bold,
    fontSize: 16.5,
    color: '#C084FC',
  },
  description: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 13.5,
    color: '#9CA3AF',
    lineHeight: 19.5,
  },
  cardsContainer: {
    gap: 11,
    marginBottom: 18,
  },
  cardWrapper: {
    borderRadius: 20,
    shadowColor: '#6D28D9',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  cardInner: {
    borderRadius: 20,
    borderWidth: 1.3,
    borderColor: 'rgba(139, 92, 246, 0.32)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingLeft: 12,
    paddingRight: 16,
    minHeight: 94,
  },
  imageContainer: {
    width: 94,
    height: 84,
    borderRadius: 15,
    overflow: 'hidden',
    backgroundColor: '#110D2C',
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.35)',
  },
  featureImage: {
    width: '100%',
    height: '100%',
  },
  textContainer: {
    flex: 1,
    marginLeft: 14,
    justifyContent: 'center',
  },
  cardTitle: {
    fontFamily: fontFamily.exo2.bold,
    fontSize: 16,
    color: '#FFFFFF',
    lineHeight: 20.5,
    letterSpacing: 0.2,
    marginBottom: 3,
  },
  cardSubtitle: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 13,
    color: '#94A3B8',
    lineHeight: 17.5,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
    marginBottom: 6,
  },
  dividerLine: {
    flex: 1,
    height: 1.2,
    maxWidth: 120,
  },
  sparkleIcon: {
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unlockNote: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 13,
    color: '#9CA3AF',
    textAlign: 'center',
    marginBottom: 16,
  },
  ctaWrapper: {
    width: '100%',
    height: 56,
    borderRadius: 28,
    shadowColor: '#9333EA',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.55,
    shadowRadius: 16,
    elevation: 8,
    marginBottom: 8,
  },
  ctaGradient: {
    width: '100%',
    height: 56,
    borderRadius: 28,
    borderWidth: 1.5,
    borderColor: 'rgba(192, 132, 252, 0.5)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaText: {
    fontFamily: fontFamily.exo2.bold,
    fontSize: 18,
    color: '#FFFFFF',
    letterSpacing: 0.4,
  },
});
