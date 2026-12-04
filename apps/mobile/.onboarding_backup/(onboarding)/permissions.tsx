/**
 * app/(onboarding)/permissions.tsx — Step 5: Notification Permission + Final Submit
 *
 * The final onboarding step:
 * 1. Requests notification permission from the OS
 * 2. Commits ALL onboarding data to Supabase:
 *    - profile row (username, display_name)
 *    - avatar_config row
 *    - user_skills rows for selected skills
 * 3. Updates user_metadata.onboarding_completed = true via Supabase Auth
 * 4. Redirects to the main app
 */
import { useState, useEffect, useRef } from 'react';
import { StyleSheet, Text, View, Alert, ScrollView } from 'react-native';
import { router } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { withTimeout } from '@/utils/async';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { Button } from '@/components/ui/Button';
import { GlassCard } from '@/components/ui/GlassCard';
import { ProgressStepper } from '@/components/ui/ProgressStepper';
import { useOnboardingStore, useAuthStore } from '@store';
import { repositories } from '@/db/repositories';
import { authService } from '@/features/auth/services';
import { supabase } from '@/lib/supabase';
import { colors, fontFamily } from '@theme';
import { BellPremiumIcon } from '@/components/ui/OnboardingIcons';

export default function PermissionsScreen() {
  const onboarding = useOnboardingStore();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [permissionGranted, setPermissionGranted] = useState<boolean | null>(null);

  const requestNotifications = async () => {
    const { status } = await Notifications.requestPermissionsAsync();
    const granted = status === 'granted';
    setPermissionGranted(granted);
    onboarding.setNotificationsGranted(granted);
  };

  const hasNavigatedAway = useRef(false);

  const submitOnboarding = async () => {
    console.log('[Onboarding] 🟢 "Begin My Journey" pressed. Starting submission...');
    setIsSubmitting(true);
    hasNavigatedAway.current = false;

    try {
      let user = useAuthStore.getState().user;
      let userId = user?.id;
      const isDevUser = __DEV__ && user?.email?.endsWith('@real-leveling.dev');

      console.log(
        `[Onboarding] Current user: ${userId}, email: ${user?.email}, isDevUser: ${isDevUser}`,
      );

      if (!userId) {
        console.warn(
          '[Onboarding] ⚠️ Zustand user missing! Falling back to authService.getSession()',
        );
        const { data } = await withTimeout(authService.getSession(), 10000, 'getSession');
        user = data?.session?.user ?? null;
        userId = user?.id;
        console.log(`[Onboarding] Fallback user ID: ${userId}`);
      }

      if (!userId) {
        console.error('[Onboarding] ❌ FATAL: User ID missing after fallback. Session was lost.');
        Alert.alert('Session Expired', 'Please sign in again.');
        hasNavigatedAway.current = true;
        router.replace('/(auth)/welcome');
        return;
      }

      if (!isDevUser) {
        console.log(`[Onboarding] 📝 Attempting to upsert profile for user: ${userId}`);
        const profilePayload = {
          id: userId,
          username: onboarding.username.trim().toLowerCase(),
          display_name: onboarding.displayName.trim() || onboarding.username.trim(),
          fitness_goal: onboarding.fitnessGoal || 'general_fitness',
          fitness_experience: onboarding.fitnessExperience || 'beginner',
          training_location: onboarding.trainingLocation || 'home',
          available_daily_time: onboarding.availableDailyTime || 30,
          onboarding_status: 'completed',
          onboarding_completed_at: new Date().toISOString(),
        };
        console.log('[Onboarding] Profile payload:', JSON.stringify(profilePayload, null, 2));

        // TEMPORARY DEBUG LOG as requested
        const { data: freshSession } = await supabase.auth.getSession();
        const activeUserId = freshSession?.session?.user?.id;
        console.log('[DEBUG] --- AUTH TRACE ---');
        console.log('[DEBUG] Payload userId:', userId);
        console.log('[DEBUG] Fresh session userId:', activeUserId);
        console.log('[DEBUG] Match exactly?:', userId === activeUserId);
        console.log('[DEBUG] --------------------');

        const profileResult = await withTimeout(
          repositories.profiles.upsertProfile(userId, profilePayload as any),
          10000,
          'upsertProfile',
        );
        console.log('[Onboarding] Profile UPSERT result:', JSON.stringify(profileResult, null, 2));

        if (!profileResult.success) {
          console.error('[Onboarding] ❌ Profile upsert failed:', profileResult.error);
          Alert.alert('Error', `Could not create your profile: ${profileResult.error.message}`);
          return;
        }

        console.log('[Onboarding] ✅ Profile created/updated successfully.');

        // 2. Create avatar config (store gender in base_model)
        console.log(`[Onboarding] 📝 Attempting to upsert avatar config...`);
        const gender = onboarding.gender || 'male';
        const avatarResult = await withTimeout(
          repositories.avatar.upsertAvatarConfig(userId, { base_model: gender }),
          10000,
          'upsertAvatarConfig',
        );

        if (!avatarResult.success) {
          console.error('[Onboarding] ❌ Avatar Config Failed:', avatarResult.error);
          Alert.alert('Error', `Could not save your avatar: ${avatarResult.error.message}`);
          return;
        }
        console.log('[Onboarding] ✅ Avatar config saved.');

        // 3. Track initial skills
        console.log(`[Onboarding] 📝 Tracking ${onboarding.selectedSkillIds.length} skills...`);
        for (const skillId of onboarding.selectedSkillIds) {
          const skillResult = await withTimeout(
            repositories.userSkills.trackSkill(userId, skillId),
            10000,
            `trackSkill ${skillId}`,
          );
          if (!skillResult.success) {
            console.error(
              `[Onboarding] ❌ Skill Tracking Failed for skill ${skillId}:`,
              skillResult.error,
            );
          }
        }
        console.log('[Onboarding] ✅ Skills tracked.');
      } else {
        console.log('[Onboarding] ⏭️ Skipped profile creation due to isDevUser = true');
      }

      // 4. Mark onboarding complete in Supabase Auth via authService
      console.log(`[Onboarding] 📝 Updating Supabase Auth user metadata...`);
      const authUpdateResult = await withTimeout(
        authService.updateUser({ data: { onboarding_completed: true } }),
        10000,
        'updateUser',
      );
      console.log(`[Onboarding] Auth update result:`, JSON.stringify(authUpdateResult, null, 2));

      if (isDevUser) {
        console.log(`[Onboarding] 🛠️ Applying local dev session bypass...`);
        const currentSession = useAuthStore.getState().session;
        if (currentSession) {
          useAuthStore.getState().setSession({
            ...currentSession,
            user: {
              ...currentSession.user,
              user_metadata: {
                ...currentSession.user.user_metadata,
                onboarding_completed: true,
              },
            },
          });
        }
      } else {
        // Refresh session so Zustand picks up the updated user metadata
        console.log(`[Onboarding] 🔄 Refreshing auth session...`);
        const { data: refreshData } = await withTimeout(
          authService.refreshSession(),
          10000,
          'refreshSession',
        );
        if (refreshData?.session) {
          useAuthStore.getState().setSession(refreshData.session);
        }
      }

      const updatedUser = useAuthStore.getState().user;
      console.log(`[Onboarding] 🔍 Updated user metadata:`, updatedUser?.user_metadata);

      // 5. Reset transient stores
      console.log(`[Onboarding] 🧹 Resetting onboarding store...`);
      onboarding.reset();

      // 6. Navigate to main app
      console.log(`[Onboarding] 🚀 Navigating to /(app)/(tabs)/`);
      hasNavigatedAway.current = true;
      router.replace('/(app)/(tabs)/');
    } catch (error) {
      console.error('[Onboarding] 💥 Unexpected Error:', error);
      Alert.alert(
        'Something went wrong',
        error instanceof Error ? error.message : 'Please try again.',
      );
    } finally {
      if (!hasNavigatedAway.current) {
        setIsSubmitting(false);
      }
    }
  };

  const submitScale = useSharedValue(1);

  useEffect(() => {
    // Hero pulse for the final submit button
    // eslint-disable-next-line react-hooks/immutability
    submitScale.value = withRepeat(
      withSequence(withTiming(1.02, { duration: 1500 }), withTiming(1, { duration: 1500 })),
      -1,
      true,
    );
  }, [submitScale]);

  const submitStyle = useAnimatedStyle(() => ({
    transform: [{ scale: submitScale.value }],
  }));

  return (
    <ScreenContainer>
      <View style={styles.container}>
        <ScrollView
          contentContainerStyle={styles.contentScroll}
          showsVerticalScrollIndicator={false}
        >
          <ProgressStepper currentStep={5} totalSteps={6} />

          <View style={styles.header}>
            <Text style={styles.step}>STEP 6 OF 6</Text>
            <Text style={styles.title}>One Last Thing</Text>
            <Text style={styles.subtitle}>
              Enable notifications to get reminded about your daily quests and milestone events.
            </Text>
          </View>

          {/* Notification card */}
          <GlassCard style={styles.notifCard} variant="elevated">
            <View style={{ alignItems: 'center', marginBottom: 8 }}>
              <BellPremiumIcon color={colors.purple.neon} size={80} />
            </View>
            <Text style={styles.notifTitle}>Stay in the Game</Text>
            <Text style={styles.notifBody}>
              Get daily quest reminders, XP milestone alerts, and level-up celebrations. You can
              change this anytime in Settings.
            </Text>

            {permissionGranted === null ? (
              <Button
                size="md"
                style={styles.notifBtn}
                variant="secondary"
                onPress={requestNotifications}
              >
                Enable Notifications
              </Button>
            ) : permissionGranted ? (
              <View style={styles.grantedBadge}>
                <Text style={styles.grantedText}>✓ Notifications enabled</Text>
              </View>
            ) : (
              <View style={styles.deniedBadge}>
                <Text style={styles.deniedText}>Notifications declined — you can enable later</Text>
              </View>
            )}
          </GlassCard>

          {/* Summary preview */}
          <GlassCard style={styles.summaryCard}>
            <Text style={styles.summaryTitle}>Onboarding Summary</Text>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Hunter Name</Text>
              <Text style={styles.summaryValue}>@{onboarding.username || '—'}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Goals:</Text>
              <Text style={styles.summaryValue}>
                {onboarding.fitnessGoal ? onboarding.fitnessGoal.replace('_', ' ') : 'None'}
              </Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Skills</Text>
              <Text style={styles.summaryValue}>{onboarding.selectedSkillIds.length} selected</Text>
            </View>
          </GlassCard>
        </ScrollView>

        <Animated.View style={[styles.footer, submitStyle]}>
          <Button
            isLoading={isSubmitting}
            size="lg"
            testID="start-journey-btn"
            onPress={submitOnboarding}
          >
            🚀 Begin My Journey
          </Button>
          {permissionGranted === null && (
            <Button
              isLoading={isSubmitting}
              size="sm"
              style={styles.skipBtn}
              variant="ghost"
              onPress={submitOnboarding}
            >
              Skip Notifications
            </Button>
          )}
        </Animated.View>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingTop: 20,
    paddingHorizontal: 24,
  },
  content: {
    flex: 1,
  },
  contentScroll: {
    flexGrow: 1,
    paddingBottom: 20,
  },
  step: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 11,
    color: colors.purple[400],
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    marginBottom: 8,
    marginTop: 20,
  },
  header: {
    marginBottom: 24,
  },
  title: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 32,
    color: colors.text.primary,
    marginBottom: 10,
  },
  subtitle: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 14,
    color: colors.text.secondary,
    lineHeight: 22,
    marginBottom: 24,
  },
  notifCard: {
    alignItems: 'center',
    marginBottom: 16,
    padding: 24,
  },
  notifEmoji: { fontSize: 48, marginBottom: 12 },
  notifTitle: {
    fontFamily: fontFamily.exo2.bold,
    fontSize: 20,
    color: colors.text.primary,
    marginBottom: 8,
    textAlign: 'center',
  },
  notifBody: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 13,
    color: colors.text.secondary,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 16,
  },
  notifBtn: {
    width: '100%',
  },
  grantedBadge: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: colors.semantic.success,
  },
  grantedText: {
    color: colors.semantic.success,
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 14,
  },
  deniedBadge: {
    backgroundColor: 'rgba(107, 47, 204, 0.1)',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  deniedText: {
    color: colors.text.muted,
    fontFamily: fontFamily.inter.regular,
    fontSize: 13,
    textAlign: 'center',
  },
  summaryCard: {
    marginBottom: 16,
  },
  summaryTitle: {
    fontFamily: fontFamily.exo2.semiBold,
    fontSize: 14,
    color: colors.text.secondary,
    marginBottom: 12,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  summaryLabel: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 13,
    color: colors.text.muted,
  },
  summaryValue: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 13,
    color: colors.text.primary,
  },
  footer: {
    paddingBottom: 32,
    gap: 8,
  },
  skipBtn: {
    alignSelf: 'center',
  },
});
