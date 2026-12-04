/* eslint-disable react-hooks/immutability */
/* eslint-disable react-hooks/exhaustive-deps */
/**
 * app/(onboarding)/skills.tsx — Step 5: Pick Your Skills
 *
 * Implements Onboarding Step 5 of 6 matching the reference image:
 * - SINGLE VERTICAL COLUMN WITH SCROLLING for all 10 skills (strictly 1-column, no grid)
 * - Exact canonical skills order: Running, Weightlifting, Calisthenics, Swimming, Yoga,
 *   Martial Arts, Cycling, Stretching, Hiking, Boxing
 * - Fullscreen immersive presentation with atmospheric hunter silhouette background
 * - Top squircle back button, 6-step progress indicator (capsule 5 active), squircle settings button
 * - Subheader motto bar ("BUILD YOUR STRENGTH STEP 5 OF 6", "DISCIPLINE BUILDS A BETTER — YOU")
 * - Header titles: "Pick Your" (white bold) / "Skills" (purple bold) + subtitle + dynamic "X/5 selected" pill counter
 * - Interactive cards with category badges (CARDIO, STRENGTH, BODYWEIGHT, etc.), vector icons,
 *   descriptions, and radio/checkmark indicators (○ vs ✓)
 * - Max 5 skill selection rule with haptic feedback
 * - Floating bottom CTA bar with purple gradient "Almost There →" pill button
 * - Clean architecture: syncs selection to Supabase `user_skills` and Zustand `onboarding.store`
 */
import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Pressable,
  Image,
  StatusBar as RNStatusBar,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useOnboardingStore, useAuthStore } from '@store';
import { repositories } from '@/db/repositories';
import { supabase } from '@lib/supabase';
import { fontFamily } from '@theme';

interface SkillItem {
  id: string;
  name: string;
  category: string;
  description: string;
  iconName: keyof typeof MaterialCommunityIcons.glyphMap;
}

const ALL_SKILLS: SkillItem[] = [
  {
    id: 'b0000000-0000-0000-0000-000000000001',
    name: 'Running',
    category: 'CARDIO',
    description: 'Cardio, stamina, and pacing',
    iconName: 'run',
  },
  {
    id: 'b0000000-0000-0000-0000-000000000004',
    name: 'Weightlifting',
    category: 'STRENGTH',
    description: 'Raw strength and hypertrophy',
    iconName: 'dumbbell',
  },
  {
    id: 'b0000000-0000-0000-0000-000000000005',
    name: 'Calisthenics',
    category: 'BODYWEIGHT',
    description: 'Bodyweight mastery and control',
    iconName: 'arm-flex',
  },
  {
    id: 'b0000000-0000-0000-0000-000000000003',
    name: 'Swimming',
    category: 'CARDIO',
    description: 'Full body endurance and breath control',
    iconName: 'swim',
  },
  {
    id: 'b0000000-0000-0000-0000-000000000006',
    name: 'Yoga',
    category: 'FLEXIBILITY',
    description: 'Flexibility, mobility, and balance',
    iconName: 'yoga',
  },
  {
    id: 'b0000000-0000-0000-0000-000000000008',
    name: 'Martial Arts',
    category: 'COMBAT',
    description: 'Combat technique, speed, and agility',
    iconName: 'karate',
  },
  {
    id: 'b0000000-0000-0000-0000-000000000002',
    name: 'Cycling',
    category: 'CARDIO',
    description: 'Lower body endurance and stamina',
    iconName: 'bike',
  },
  {
    id: 'b0000000-0000-0000-0000-000000000007',
    name: 'Stretching',
    category: 'RECOVERY',
    description: 'Recovery and injury prevention',
    iconName: 'human-handsup',
  },
  {
    id: 'b0000000-0000-0000-0000-000000000009',
    name: 'Hiking',
    category: 'OUTDOOR',
    description: 'Outdoor endurance and mental strength',
    iconName: 'hiking',
  },
  {
    id: 'b0000000-0000-0000-0000-000000000010',
    name: 'Boxing',
    category: 'COMBAT',
    description: 'Power, reflexes, and conditioning',
    iconName: 'boxing-glove',
  },
];

export default function SkillsScreen() {
  const insets = useSafeAreaInsets();
  const storedSkillIds = useOnboardingStore((s) => s.selectedSkillIds);
  const setSelectedSkillIds = useOnboardingStore((s) => s.setSelectedSkillIds);
  const toggleStoreSkill = useOnboardingStore((s) => s.toggleSkill);

  const [selectedIds, setSelectedIds] = useState<string[]>(storedSkillIds || []);
  const [isSaving, setIsSaving] = useState(false);

  // Immersive fullscreen mode
  useEffect(() => {
    RNStatusBar.setHidden(true, 'fade');
    return () => {
      RNStatusBar.setHidden(false, 'fade');
    };
  }, []);

  // Hydrate from backend if authenticated and local selection is empty
  useEffect(() => {
    let isMounted = true;
    async function hydrateBackendSkills() {
      if (selectedIds.length > 0) return;
      try {
        const user = useAuthStore.getState().user;
        if (!user?.id) return;

        const result = await repositories.userSkills.getUserSkills(user.id);
        if (result.success && result.data && result.data.length > 0 && isMounted) {
          const loadedIds = result.data.map((item) => item.skill_id);
          setSelectedIds(loadedIds);
          setSelectedSkillIds(loadedIds);
        }
      } catch (err) {
        console.warn('[SkillsScreen] Error loading backend user skills:', err);
      }
    }

    hydrateBackendSkills();
    return () => {
      isMounted = false;
    };
  }, []);

  const handleToggleSkill = (skillId: string) => {
    const isSelected = selectedIds.includes(skillId);

    if (isSelected) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      const nextIds = selectedIds.filter((id) => id !== skillId);
      setSelectedIds(nextIds);
      toggleStoreSkill(skillId);
    } else {
      if (selectedIds.length >= 5) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        Alert.alert(
          'Limit Reached',
          'You can select up to 5 core skills to start your Hunter training. Deselect a skill to choose another.',
        );
        return;
      }
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      const nextIds = [...selectedIds, skillId];
      setSelectedIds(nextIds);
      toggleStoreSkill(skillId);
    }
  };

  const handleBack = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.back();
  };

  const handleSettings = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    Alert.alert(
      'Hunter Onboarding',
      'Step 5: Core Disciplines\n\nChoose up to 5 focus skills for your progression and quests. You can unlock additional skills later.',
      [
        { text: 'Continue', style: 'cancel' },
        {
          text: 'Sign Out',
          style: 'destructive',
          onPress: async () => {
            await supabase.auth.signOut();
            router.replace('/(auth)/welcome');
          },
        },
      ],
    );
  };

  const handleConfirmAndContinue = async () => {
    if (selectedIds.length === 0) {
      Alert.alert(
        'Selection Required',
        'Please select at least 1 skill to start your hunter journey.',
      );
      return;
    }

    if (selectedIds.length > 5) {
      Alert.alert(
        'Limit Exceeded',
        'You can select a maximum of 5 skills. Please deselect some skills before continuing.',
      );
      return;
    }

    setIsSaving(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    try {
      const user = useAuthStore.getState().user;
      if (user?.id) {
        const syncResult = await repositories.userSkills.syncUserSkills(user.id, selectedIds);
        if (!syncResult.success) {
          throw new Error(syncResult.error?.message || 'Failed to save skills to server.');
        }
      }

      // Sync state to Onboarding Store
      setSelectedSkillIds(selectedIds);

      // Navigate to Step 6: Permissions
      router.push('/(onboarding)/permissions');
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Connection issue';
      console.warn('[SkillsScreen] Error saving skills:', errorMessage);
      Alert.alert(
        'Server Sync Notice',
        `Unable to save your skill selections: ${errorMessage}.\n\nPlease check your connection and try again.`,
        [
          { text: 'Retry', onPress: () => handleConfirmAndContinue() },
          { text: 'Cancel', style: 'cancel' },
        ],
      );
    } finally {
      setIsSaving(false);
    }
  };

  const canContinue = selectedIds.length > 0 && !isSaving;

  return (
    <View style={styles.root}>
      <StatusBar hidden={true} />

      {/* Atmospheric Hunter Background Artwork */}
      <View pointerEvents="none" style={styles.bgContainer}>
        <Image
          resizeMode="cover"
          source={require('../../assets/images/onboarding_hunter_bg.jpg')}
          style={styles.bgImage}
        />
        <LinearGradient
          colors={[
            'rgba(9, 6, 20, 0.4)',
            'rgba(9, 6, 20, 0.72)',
            'rgba(9, 6, 20, 0.92)',
            '#090614',
          ]}
          locations={[0, 0.28, 0.68, 1]}
          style={StyleSheet.absoluteFill}
        />
      </View>

      {/* Top Header: Squircle Back, 6-Step Stepper, Squircle Settings */}
      <View style={[styles.topHeader, { paddingTop: Math.max(insets.top, 14) + 4 }]}>
        <Pressable
          accessibilityLabel="Go back"
          accessibilityRole="button"
          style={({ pressed }) => [styles.headerSquircle, pressed && styles.pressedState]}
          onPress={handleBack}
        >
          <Ionicons color="#E2E8F0" name="chevron-back" size={20} />
        </Pressable>

        {/* 6-Step Stepper (Step 1-4 completed dots, Step 5 active capsule, Step 6 inactive dot) */}
        <View style={styles.headerCenter}>
          <View style={styles.stepperRow}>
            <View style={styles.stepDotCompleted} />
            <View style={styles.stepDotCompleted} />
            <View style={styles.stepDotCompleted} />
            <View style={styles.stepDotCompleted} />
            <View style={styles.stepCapsuleActive} />
            <View style={styles.stepDotInactive} />
          </View>
        </View>

        <Pressable
          accessibilityLabel="Settings"
          accessibilityRole="button"
          style={({ pressed }) => [styles.headerSquircle, pressed && styles.pressedState]}
          onPress={handleSettings}
        >
          <Ionicons color="#E2E8F0" name="settings-sharp" size={19} />
        </Pressable>
      </View>

      {/* Motto Subheader Bar */}
      <View style={styles.mottoBar}>
        <View style={styles.mottoLeft}>
          <Text style={styles.mottoTag}>BUILD YOUR STRENGTH</Text>
          <Text style={styles.mottoStep}>STEP 5 OF 6</Text>
        </View>
        <Text style={styles.mottoRight}>DISCIPLINE BUILDS A BETTER — YOU</Text>
      </View>

      {/* Single Vertical Scrolling Column for all 10 Skills */}
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 16) + 120 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Title and Dynamic Counter Header */}
        <View style={styles.titleSection}>
          <View style={styles.titleTextContainer}>
            <Text style={styles.titleWhite}>Pick Your</Text>
            <Text style={styles.titlePurple}>Skills</Text>
            <Text style={styles.subtitle}>
              Choose up to 5 skills to start leveling.{'\n'}You can add more later.
            </Text>
          </View>

          {/* Dynamic Counter Badge */}
          <View style={styles.counterBadge}>
            <Text style={styles.counterText}>{selectedIds.length}/5 selected</Text>
          </View>
        </View>

        {/* 10 Vertical Skill Cards */}
        <View style={styles.cardsContainer}>
          {ALL_SKILLS.map((skill, index) => {
            const isSelected = selectedIds.includes(skill.id);
            const isMaxed = !isSelected && selectedIds.length >= 5;

            return (
              <Animated.View
                key={skill.id}
                entering={FadeInDown.delay(index * 35).springify()}
                style={styles.cardWrapper}
              >
                <Pressable
                  accessibilityLabel={`${skill.name}, ${skill.category}`}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: isSelected, disabled: isMaxed }}
                  style={({ pressed }) => [
                    styles.skillCard,
                    isSelected && styles.skillCardSelected,
                    isMaxed && styles.skillCardDisabled,
                    pressed && styles.pressedState,
                  ]}
                  onPress={() => handleToggleSkill(skill.id)}
                >
                  {/* Left Vector Icon Container */}
                  <View style={[styles.iconContainer, isSelected && styles.iconContainerSelected]}>
                    <MaterialCommunityIcons
                      color={isSelected ? '#C084FC' : '#E2E8F0'}
                      name={skill.iconName}
                      size={24}
                    />
                  </View>

                  {/* Middle Info (Title, Category Badge, Description) */}
                  <View style={styles.infoContainer}>
                    <View style={styles.nameCategoryRow}>
                      <Text
                        numberOfLines={1}
                        style={[styles.skillName, isSelected && styles.skillNameSelected]}
                      >
                        {skill.name}
                      </Text>
                      <View style={styles.categoryBadge}>
                        <Text style={styles.categoryText}>{skill.category}</Text>
                      </View>
                    </View>

                    <Text numberOfLines={1} style={styles.skillDescription}>
                      {skill.description}
                    </Text>
                  </View>

                  {/* Right Checkbox / Radio Indicator */}
                  <View
                    style={[styles.indicatorCircle, isSelected && styles.indicatorCircleSelected]}
                  >
                    {isSelected && <Ionicons color="#FFFFFF" name="checkmark" size={14} />}
                  </View>
                </Pressable>
              </Animated.View>
            );
          })}
        </View>

        {/* Atmospheric Motivational Footer */}
        <View style={styles.matrixFooter}>
          <Text style={styles.matrixFooterTitle}>HUNTER SPECIALIZATION MATRIX</Text>
          <Text style={styles.matrixFooterSubtitle}>
            EACH DISCIPLINE FORGES A UNIQUE PATH TO S-RANK
          </Text>
        </View>
      </ScrollView>

      {/* Floating Bottom CTA Bar */}
      <View
        pointerEvents="box-none"
        style={[styles.bottomCtaContainer, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]}
      >
        <LinearGradient
          colors={['transparent', 'rgba(9, 6, 20, 0.88)', '#090614']}
          pointerEvents="none"
          style={StyleSheet.absoluteFill}
        />

        <Pressable
          accessibilityLabel="Almost There"
          accessibilityRole="button"
          accessibilityState={{ disabled: !canContinue }}
          disabled={!canContinue}
          style={({ pressed }) => [
            styles.ctaButtonWrapper,
            !canContinue && styles.ctaDisabled,
            pressed && canContinue && styles.pressedState,
          ]}
          onPress={handleConfirmAndContinue}
        >
          <LinearGradient
            colors={
              canContinue
                ? ['#A855F7', '#7C3AED']
                : ['rgba(88, 28, 135, 0.35)', 'rgba(59, 7, 100, 0.35)']
            }
            end={{ x: 1, y: 0.5 }}
            start={{ x: 0, y: 0.5 }}
            style={styles.ctaGradient}
          >
            {isSaving ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <Text style={[styles.ctaText, !canContinue && styles.ctaTextDisabled]}>
                Almost There →
              </Text>
            )}
          </LinearGradient>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#090614',
  },
  bgContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  bgImage: {
    width: '100%',
    height: '100%',
    opacity: 0.38,
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 8,
    zIndex: 10,
  },
  headerSquircle: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  stepDotCompleted: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#C084FC',
  },
  stepCapsuleActive: {
    width: 28,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#C084FC',
  },
  stepDotInactive: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(148, 163, 184, 0.3)',
  },
  mottoBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 10,
  },
  mottoLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  mottoTag: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 10,
    color: '#A855F7',
    letterSpacing: 1.2,
  },
  mottoStep: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 10,
    color: '#64748B',
    letterSpacing: 1,
  },
  mottoRight: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 9,
    color: 'rgba(148, 163, 184, 0.55)',
    letterSpacing: 0.8,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 6,
  },
  titleSection: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 20,
    paddingTop: 4,
  },
  titleTextContainer: {
    flex: 1,
    paddingRight: 12,
  },
  titleWhite: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 34,
    color: '#FFFFFF',
    letterSpacing: 0.3,
    lineHeight: 38,
  },
  titlePurple: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 34,
    color: '#C084FC',
    letterSpacing: 0.3,
    lineHeight: 38,
    marginBottom: 8,
  },
  subtitle: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 13.5,
    color: '#94A3B8',
    lineHeight: 20,
  },
  counterBadge: {
    backgroundColor: 'rgba(168, 85, 247, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(168, 85, 247, 0.35)',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginTop: 4,
  },
  counterText: {
    fontFamily: fontFamily.mono.semiBold,
    fontSize: 12,
    color: '#C084FC',
    letterSpacing: 0.5,
  },
  cardsContainer: {
    gap: 10,
  },
  cardWrapper: {
    width: '100%',
  },
  skillCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(18, 14, 34, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 18,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  skillCardSelected: {
    backgroundColor: 'rgba(38, 20, 68, 0.85)',
    borderWidth: 1.5,
    borderColor: '#A855F7',
    shadowColor: '#A855F7',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 6,
  },
  skillCardDisabled: {
    opacity: 0.45,
  },
  iconContainer: {
    width: 46,
    height: 46,
    borderRadius: 13,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  iconContainerSelected: {
    backgroundColor: 'rgba(168, 85, 247, 0.22)',
    borderWidth: 1,
    borderColor: '#A855F7',
  },
  infoContainer: {
    flex: 1,
    justifyContent: 'center',
    paddingRight: 10,
  },
  nameCategoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  skillName: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 16,
    color: '#F8FAFC',
    letterSpacing: 0.2,
  },
  skillNameSelected: {
    color: '#FFFFFF',
  },
  categoryBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
  },
  categoryText: {
    fontFamily: fontFamily.mono.semiBold,
    fontSize: 9.5,
    color: '#C084FC',
    letterSpacing: 0.8,
  },
  skillDescription: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 12.5,
    color: '#94A3B8',
    lineHeight: 17,
  },
  indicatorCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: 'rgba(148, 163, 184, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  indicatorCircleSelected: {
    backgroundColor: '#A855F7',
    borderColor: '#A855F7',
  },
  matrixFooter: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 24,
    marginBottom: 10,
    paddingVertical: 12,
  },
  matrixFooterTitle: {
    fontFamily: fontFamily.mono.semiBold,
    fontSize: 10,
    color: 'rgba(192, 132, 252, 0.65)',
    letterSpacing: 1.5,
    marginBottom: 4,
  },
  matrixFooterSubtitle: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 9.5,
    color: 'rgba(148, 163, 184, 0.45)',
    letterSpacing: 1,
  },
  bottomCtaContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  ctaButtonWrapper: {
    width: '100%',
    height: 54,
    borderRadius: 27,
    overflow: 'hidden',
  },
  ctaGradient: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaText: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 16,
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  ctaTextDisabled: {
    color: 'rgba(255, 255, 255, 0.35)',
  },
  ctaDisabled: {
    opacity: 0.65,
  },
  pressedState: {
    opacity: 0.85,
    transform: [{ scale: 0.985 }],
  },
});
