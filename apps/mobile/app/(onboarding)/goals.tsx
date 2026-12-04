/* eslint-disable react-hooks/immutability */
/**
 * app/(onboarding)/goals.tsx — Step 2: Goal Selection
 *
 * Exact visual match to the reference design:
 * - Clean dark background with subtle, restrained purple ambient atmosphere
 * - Top bar: centered 6-step progress stepper (step 2 active glowing pill) & circular glass settings button
 * - Header: STEP 2 OF 6, two-tone "Choose Your Primary Goal", and exact subtitle
 * - Four full-width horizontal glassmorphic goal cards with prominent icon squircles:
 *   1. Weight Loss (Flame icon, default selected)
 *   2. Muscle Gain (Dumbbell icon)
 *   3. General Fitness (Running figure icon)
 *   4. Deep Work (Brain icon)
 * - Selection UI: Selected option has bright purple border (#A855F7), ambient purple glow,
 *   and purple filled circular check indicator with white checkmark.
 * - Pinned bottom CTA: centered rounded rectangle "Continue →" with purple gradient and strong glow
 * - Completely preserves store state, Supabase integration, testIDs, and routing
 */
import React from 'react';
import { StyleSheet, Text, View, ScrollView, Pressable, Alert } from 'react-native';
import Animated, {
  FadeInDown,
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from 'react-native-reanimated';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';
import Svg, { Path, Circle } from 'react-native-svg';
import { Flame, Dumbbell, Brain } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { ProgressStepper } from '@/components/ui/ProgressStepper';
import { useOnboardingStore } from '@store';
import { supabase } from '@lib/supabase';
import { colors, fontFamily } from '@theme';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface GoalOption {
  id: 'weight_loss' | 'muscle_gain' | 'general_fitness' | 'deep_work';
  label: string;
  description: string;
}

const GOALS_LIST: GoalOption[] = [
  {
    id: 'weight_loss',
    label: 'Weight Loss',
    description: 'Burn fat, improve fitness, and build healthier habits.',
  },
  {
    id: 'muscle_gain',
    label: 'Muscle Gain',
    description: 'Build strength, muscle, and physical confidence.',
  },
  {
    id: 'general_fitness',
    label: 'General Fitness',
    description: 'Improve your strength, stamina, mobility, and overall health.',
  },
  {
    id: 'deep_work',
    label: 'Deep Work',
    description: 'Build focus, reduce distractions, and get meaningful work done.',
  },
];

function GoalRunnerIcon({ color = '#FFFFFF', size = 26 }: { color?: string; size?: number }) {
  return (
    <Svg fill="none" height={size} viewBox="0 0 24 24" width={size}>
      <Circle cx="14" cy="4" fill={color} r="2" />
      <Path
        d="M10.5 8L8 11.5L4.5 10.5M10.5 8L13.5 11L18 9.5M11 8L9.5 13.5L6 16.5M9.5 13.5L13.5 16L14.5 21"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2.2"
      />
    </Svg>
  );
}

function renderGoalIcon(goalId: GoalOption['id'], isSelected: boolean) {
  const iconColor = isSelected ? '#E879F9' : '#C4B5FD';
  const size = 26;

  switch (goalId) {
    case 'weight_loss':
      return <Flame color={iconColor} size={size} />;
    case 'muscle_gain':
      return <Dumbbell color={iconColor} size={size} />;
    case 'general_fitness':
      return <GoalRunnerIcon color={iconColor} size={size} />;
    case 'deep_work':
      return <Brain color={iconColor} size={size} />;
    default:
      return null;
  }
}

export default function GoalsScreen() {
  const insets = useSafeAreaInsets();
  const { selectedGoals, toggleGoal } = useOnboardingStore();

  const currentSelectedGoals = selectedGoals || [];
  const canContinue = currentSelectedGoals.length >= 2 && currentSelectedGoals.length <= 3;

  // Reanimated button press animation values
  const scale = useSharedValue(1);

  const animatedBtnStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = () => {
    scale.value = withSpring(0.97, { damping: 15, stiffness: 300 });
  };

  const handlePressOut = () => {
    scale.value = withSpring(1, { damping: 15, stiffness: 300 });
  };

  const handleSettings = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    Alert.alert('Goal Selection', 'Step 2 of 5: Choose your primary fitness path.', [
      { text: 'Continue', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => {
          await supabase.auth.signOut();
          router.replace('/(auth)/welcome');
        },
      },
    ]);
  };

  const handleToggleGoal = (goalId: GoalOption['id']) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const isSelected = currentSelectedGoals.includes(goalId);
    if (isSelected) {
      toggleGoal(goalId);
    } else if (currentSelectedGoals.length < 3) {
      toggleGoal(goalId);
    }
  };

  const handleContinue = () => {
    if (!canContinue) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    router.push('/(onboarding)/experience');
  };

  return (
    <ScreenContainer edges={['top', 'left', 'right']} style={styles.screenContainerOverride}>
      {/* Subtle Top Ambient Purple Atmosphere */}
      <LinearGradient
        colors={['rgba(124, 58, 237, 0.14)', 'rgba(76, 29, 149, 0.04)', 'transparent']}
        pointerEvents="none"
        style={styles.topAmbientGlow}
      />

      {/* Subtle Bottom Ambient Purple Atmosphere */}
      <LinearGradient
        colors={['transparent', 'rgba(109, 40, 217, 0.06)', 'rgba(76, 29, 149, 0.12)']}
        pointerEvents="none"
        style={styles.bottomAmbientGlow}
      />

      <View style={styles.container}>
        <ScrollView
          bounces={false}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          style={styles.scrollView}
        >
          {/* Top Bar: Centered Progress Stepper & Settings Button */}
          <View style={styles.topBar}>
            <View style={styles.topBarSide} />
            <View style={styles.stepperContainer}>
              <ProgressStepper currentStep={1} totalSteps={5} />
            </View>
            <View style={styles.settingsWrapper}>
              <View style={styles.settingsHalo} />
              <Pressable
                accessibilityLabel="Settings"
                accessibilityRole="button"
                style={({ pressed }) => [styles.settingsBtn, pressed && styles.pressedState]}
                onPress={handleSettings}
              >
                <Ionicons color="#F5F3FF" name="settings-sharp" size={22} />
              </Pressable>
            </View>
          </View>

          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.step}>STEP 2 OF 5</Text>
            <Text style={styles.title}>
              <Text style={styles.titleWhite}>Choose Your </Text>
              <Text style={styles.titlePurple}>Primary Goal</Text>
            </Text>
            <Text style={styles.subtitle}>
              Select your primary path. Your missions and progression will be personalized based on
              this goal.
            </Text>
          </View>

          {/* Goal Cards */}
          <View style={styles.cardsContainer}>
            {GOALS_LIST.map((goal, index) => {
              const isSelected = currentSelectedGoals.includes(goal.id);
              return (
                <Animated.View
                  key={goal.id}
                  entering={FadeInDown.delay(index * 50).springify()}
                  style={styles.cardCol}
                >
                  <Pressable
                    accessibilityLabel={goal.label}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: isSelected }}
                    style={({ pressed }) => [
                      styles.cardWrapper,
                      isSelected && styles.cardWrapperSelected,
                      pressed && styles.pressedState,
                    ]}
                    testID={`goal-${goal.id}`}
                    onPress={() => handleToggleGoal(goal.id)}
                  >
                    <LinearGradient
                      colors={
                        isSelected
                          ? ['rgba(48, 20, 90, 0.92)', 'rgba(24, 11, 48, 0.96)']
                          : ['rgba(20, 15, 42, 0.82)', 'rgba(12, 9, 28, 0.90)']
                      }
                      end={{ x: 1, y: 1 }}
                      start={{ x: 0, y: 0 }}
                      style={[styles.cardInner, isSelected && styles.cardInnerSelected]}
                    >
                      {/* Left Icon Squircle */}
                      <LinearGradient
                        colors={isSelected ? ['#3B1278', '#200B44'] : ['#1A153A', '#110D2C']}
                        end={{ x: 1, y: 1 }}
                        start={{ x: 0, y: 0 }}
                        style={[styles.iconBox, isSelected && styles.iconBoxSelected]}
                      >
                        {renderGoalIcon(goal.id, isSelected)}
                      </LinearGradient>

                      {/* Card Content */}
                      <View style={styles.labelContainer}>
                        <Text style={[styles.cardTitle, isSelected && styles.cardTitleSelected]}>
                          {goal.label}
                        </Text>
                        <Text
                          ellipsizeMode="tail"
                          numberOfLines={2}
                          style={[
                            styles.cardDescription,
                            isSelected && styles.cardDescriptionSelected,
                          ]}
                        >
                          {goal.description}
                        </Text>
                      </View>

                      {/* Selection Radio / Check Indicator */}
                      <View
                        style={[
                          styles.indicatorCircle,
                          isSelected && styles.indicatorCircleSelected,
                        ]}
                      >
                        {isSelected && <Ionicons color="#FFFFFF" name="checkmark" size={16} />}
                      </View>
                    </LinearGradient>
                  </Pressable>
                </Animated.View>
              );
            })}
          </View>
        </ScrollView>

        {/* Pinned Bottom Continue CTA Button */}
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]}>
          <AnimatedPressable
            accessibilityLabel="Continue"
            accessibilityRole="button"
            accessibilityState={{ disabled: !canContinue }}
            disabled={!canContinue}
            style={[
              styles.continueBtnWrapper,
              animatedBtnStyle,
              !canContinue && styles.continueBtnDisabled,
            ]}
            onPress={canContinue ? handleContinue : undefined}
            onPressIn={canContinue ? handlePressIn : undefined}
            onPressOut={canContinue ? handlePressOut : undefined}
          >
            <LinearGradient
              colors={canContinue ? ['#7C3AED', '#9333EA'] : ['#6B2FCC', '#6B2FCC']}
              end={{ x: 1, y: 1 }}
              start={{ x: 0, y: 0 }}
              style={[
                styles.continueBtnGradient,
                !canContinue && styles.continueBtnGradientDisabled,
              ]}
            >
              <Text style={styles.continueBtnText}>Continue →</Text>
            </LinearGradient>
          </AnimatedPressable>
        </View>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  screenContainerOverride: {
    paddingHorizontal: 0,
    backgroundColor: '#070512',
  },
  topAmbientGlow: {
    position: 'absolute',
    top: -60,
    left: -40,
    right: -40,
    height: 320,
    borderRadius: 160,
  },
  bottomAmbientGlow: {
    position: 'absolute',
    bottom: -40,
    left: -40,
    right: -40,
    height: 300,
    borderRadius: 150,
  },
  container: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 22,
    paddingTop: 4,
    paddingBottom: 16,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 4,
    marginBottom: 16,
  },
  topBarSide: {
    width: 52,
    height: 52,
  },
  stepperContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingsWrapper: {
    width: 52,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingsHalo: {
    position: 'absolute',
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.22)',
  },
  settingsBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: 'rgba(26, 20, 52, 0.85)',
    borderWidth: 1.5,
    borderColor: 'rgba(168, 85, 247, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#A855F7',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.45,
    shadowRadius: 10,
    elevation: 5,
  },
  header: {
    marginTop: 4,
    marginBottom: 20,
  },
  step: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 13,
    color: colors.purple[400],
    letterSpacing: 2,
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  title: {
    marginBottom: 8,
  },
  titleWhite: {
    fontFamily: fontFamily.exo2.bold,
    fontSize: 32,
    color: colors.text.primary,
    lineHeight: 38,
  },
  titlePurple: {
    fontFamily: fontFamily.exo2.bold,
    fontSize: 32,
    color: '#C084FC',
    lineHeight: 38,
    textShadowColor: 'rgba(192, 132, 252, 0.70)',
    textShadowRadius: 14,
    textShadowOffset: { width: 0, height: 0 },
  },
  subtitle: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 14.5,
    color: '#9CA3AF',
    lineHeight: 21,
  },
  cardsContainer: {
    width: '100%',
    gap: 12,
  },
  cardCol: {
    width: '100%',
  },
  cardWrapper: {
    borderRadius: 20,
    shadowColor: '#6D28D9',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 2,
  },
  cardWrapperSelected: {
    shadowColor: '#A855F7',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.65,
    shadowRadius: 14,
    elevation: 8,
  },
  cardInner: {
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: 'rgba(139, 92, 246, 0.28)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 13,
    paddingLeft: 13,
    paddingRight: 15,
    minHeight: 88,
  },
  cardInnerSelected: {
    borderColor: '#A855F7',
    borderWidth: 1.8,
  },
  iconBox: {
    width: 52,
    height: 52,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.22)',
  },
  iconBoxSelected: {
    borderColor: 'rgba(216, 180, 254, 0.5)',
  },
  labelContainer: {
    flex: 1,
    marginLeft: 13,
    marginRight: 10,
    justifyContent: 'center',
  },
  cardTitle: {
    color: '#FFFFFF',
    fontFamily: fontFamily.exo2.bold,
    fontSize: 16.5,
    letterSpacing: 0.3,
    marginBottom: 2,
  },
  cardTitleSelected: {
    color: '#FFFFFF',
  },
  cardDescription: {
    color: '#94A3B8',
    fontFamily: fontFamily.inter.regular,
    fontSize: 13,
    lineHeight: 17.5,
  },
  cardDescriptionSelected: {
    color: '#D8B4FE',
  },
  indicatorCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1.8,
    borderColor: 'rgba(139, 92, 246, 0.40)',
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  indicatorCircleSelected: {
    borderColor: '#C084FC',
    borderWidth: 1.5,
    backgroundColor: '#A855F7',
  },
  footer: {
    paddingHorizontal: 22,
    paddingTop: 10,
    flexShrink: 0,
    width: '100%',
  },
  continueBtnWrapper: {
    width: '100%',
    height: 56,
    borderRadius: 28,
    shadowColor: '#9333EA',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.6,
    shadowRadius: 16,
    elevation: 8,
  },
  continueBtnDisabled: {
    opacity: 0.45,
    shadowOpacity: 0,
    elevation: 0,
  },
  continueBtnGradient: {
    width: '100%',
    height: 56,
    borderRadius: 28,
    borderWidth: 1.5,
    borderColor: 'rgba(192, 132, 252, 0.5)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  continueBtnGradientDisabled: {
    borderColor: colors.purple[400],
  },
  continueBtnText: {
    color: '#FFFFFF',
    fontFamily: fontFamily.exo2.bold,
    fontSize: 18,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  pressedState: {
    opacity: 0.88,
    transform: [{ scale: 0.98 }],
  },
});
