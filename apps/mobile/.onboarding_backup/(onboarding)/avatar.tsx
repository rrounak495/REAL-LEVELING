/* eslint-disable react-hooks/exhaustive-deps */
/**
 * app/(onboarding)/avatar.tsx — Step 2 of 6: Choose Your Hunter
 *
 * Clean, native React Native UI implementation matching the original reference design:
 * - Plain dark/premium void background (#060713) with ZERO background artwork, moon, or mountains.
 * - Top header with 6-step progress indicator and top-right Settings icon.
 * - Header sub-title: "CHOOSE YOUR HUNTER — 1 / 2".
 * - Centered title: "Choose Your Hunter" and subtitle "Your journey begins here.".
 * - Two side-by-side selectable cards: Male (left) and Female (right) using clean vector line icons.
 * - Mutually exclusive selection with active neon purple border and glow.
 * - Bottom full-width pill button: "Preview →" advancing to Goals selection.
 * - Zero character artwork, zero image cropping, zero placeholder rectangles.
 * - Fully synchronized with useOnboardingStore, useAvatarStore, and Supabase avatar_configs.
 */
import { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  Text,
  View,
  Pressable,
  Platform,
  StatusBar as RNStatusBar,
  Alert,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useOnboardingStore, useAuthStore } from '@store';
import { useAvatarStore } from '@/store/avatar.store';
import { repositories } from '@/db/repositories';
import { supabase } from '@lib/supabase';
import { colors, fontFamily } from '@theme';
import { HunterMaleIcon, HunterFemaleIcon } from '@/components/ui/OnboardingIcons';
import { ProgressStepper } from '@/components/ui/ProgressStepper';
import { Button } from '@/components/ui/Button';

export default function AvatarScreen() {
  const insets = useSafeAreaInsets();

  const { gender: storedGender, setGender: setOnboardingGender } = useOnboardingStore();
  const avatarStoreGender = useAvatarStore((s) => s.gender);
  const setAvatarStoreGender = useAvatarStore((s) => s.setGender);

  // User interaction flag to prevent async hydration from clobbering user selection
  const userInteractedRef = useRef(false);

  // Gender state (mutually exclusive: 'male' | 'female' | null)
  const [selectedGender, setSelectedGender] = useState<'male' | 'female' | null>(
    storedGender || (avatarStoreGender as 'male' | 'female') || null,
  );

  const [isSaving, setIsSaving] = useState(false);

  // Status bar styling
  useEffect(() => {
    if (Platform.OS === 'android') {
      RNStatusBar.setTranslucent(true);
      RNStatusBar.setBackgroundColor('transparent');
    }
  }, []);

  // Sync state if store updates externally and user hasn't touched the screen
  useEffect(() => {
    if (
      storedGender &&
      (storedGender === 'male' || storedGender === 'female') &&
      !userInteractedRef.current
    ) {
      setSelectedGender(storedGender);
    }
  }, [storedGender]);

  // Hydrate from backend if not already set in local store
  useEffect(() => {
    let isMounted = true;
    async function loadBackendGender() {
      try {
        if (userInteractedRef.current || useOnboardingStore.getState().gender) {
          return;
        }

        const user = useAuthStore.getState().user;
        if (!user?.id) return;

        // 1. Check auth metadata
        const metadataGender = user.user_metadata?.gender;
        if (metadataGender === 'male' || metadataGender === 'female') {
          if (isMounted && !userInteractedRef.current && !useOnboardingStore.getState().gender) {
            setSelectedGender(metadataGender);
            setOnboardingGender(metadataGender);
            setAvatarStoreGender(metadataGender);
            return;
          }
        }

        // 2. Query Supabase avatar_configs table
        const configRes = await repositories.avatar.getAvatarConfig(user.id);
        if (configRes.success && configRes.data?.base_model) {
          const loaded =
            configRes.data.base_model === 'female' || configRes.data.base_model === 'default_female'
              ? 'female'
              : 'male';
          if (isMounted && !userInteractedRef.current && !useOnboardingStore.getState().gender) {
            setSelectedGender(loaded);
            setOnboardingGender(loaded);
            setAvatarStoreGender(loaded);
          }
        }
      } catch (e) {
        console.warn('[AvatarScreen] Error fetching backend avatar config:', e);
      }
    }

    loadBackendGender();
    return () => {
      isMounted = false;
    };
  }, [setAvatarStoreGender, setOnboardingGender]);

  // Handle gender selection
  const handleSelectGender = (gender: 'male' | 'female') => {
    userInteractedRef.current = true;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedGender(gender);
    setOnboardingGender(gender);
    setAvatarStoreGender(gender);

    // Background sync to Supabase
    const user = useAuthStore.getState().user;
    if (user?.id) {
      repositories.avatar.upsertAvatarConfig(user.id, { base_model: gender }).catch((err) => {
        console.warn('[AvatarScreen] Background avatar config update error:', err);
      });

      supabase.auth.updateUser({ data: { gender } }).catch((err) => {
        console.warn('[AvatarScreen] Background auth metadata update error:', err);
      });
    }
  };

  // Settings dialog
  const handleSettings = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    Alert.alert(
      'Hunter Selection',
      'Step 2: Choose Your Hunter\n\nSelect your hunter archetype to personalize your journey. You can customize this later in Profile Settings.',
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

  // Advance to Next Step (Goals)
  const handleConfirmAndContinue = async () => {
    if (!selectedGender) return;

    setIsSaving(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    try {
      const user = useAuthStore.getState().user;
      if (user?.id) {
        await repositories.avatar.upsertAvatarConfig(user.id, {
          base_model: selectedGender,
        });
        await supabase.auth.updateUser({ data: { gender: selectedGender } });
      }

      setOnboardingGender(selectedGender);
      setAvatarStoreGender(selectedGender);

      router.push('/(onboarding)/goals');
    } catch (e: unknown) {
      console.warn('[AvatarScreen] Error advancing to Step 3:', e);
      setOnboardingGender(selectedGender);
      setAvatarStoreGender(selectedGender);
      router.push('/(onboarding)/goals');
    } finally {
      setIsSaving(false);
    }
  };

  const topInset = Math.max(
    insets.top,
    Platform.OS === 'android' ? RNStatusBar.currentHeight || 24 : 20,
  );
  const bottomInset = Math.max(insets.bottom, 16);

  return (
    <View style={[styles.root, { paddingTop: topInset + 12, paddingBottom: bottomInset }]}>
      <StatusBar style="light" />

      {/* Top Bar: Progress Stepper & Settings Button */}
      <View style={styles.topBar}>
        <View style={styles.headerCenter}>
          <ProgressStepper currentStep={1} totalSteps={6} />
          <Text style={styles.stepCounter}>CHOOSE YOUR HUNTER — 1 / 2</Text>
        </View>

        <Pressable
          accessibilityLabel="Settings"
          accessibilityRole="button"
          style={({ pressed }) => [styles.settingsBtn, pressed && styles.pressedState]}
          onPress={handleSettings}
        >
          <Ionicons color="#94A3B8" name="settings-sharp" size={20} />
        </Pressable>
      </View>

      {/* Main Title Section */}
      <View style={styles.titleSection}>
        <Text style={styles.title}>Choose Your Hunter</Text>
        <Text style={styles.subtitle}>Your journey begins here.</Text>
      </View>

      {/* Side-by-Side Gender Selection Cards */}
      <View style={styles.cardsRow}>
        {/* Male Hunter Card */}
        <Pressable
          accessibilityLabel="Select Male Hunter"
          accessibilityRole="radio"
          accessibilityState={{ selected: selectedGender === 'male' }}
          style={({ pressed }) => [
            styles.card,
            selectedGender === 'male' && styles.cardSelected,
            pressed && styles.pressedState,
          ]}
          onPress={() => handleSelectGender('male')}
        >
          <HunterMaleIcon
            color={selectedGender === 'male' ? colors.purple.neon : '#8B8BA7'}
            size={72}
          />
          <Text style={[styles.cardLabel, selectedGender === 'male' && styles.cardLabelSelected]}>
            Male
          </Text>
        </Pressable>

        {/* Female Hunter Card */}
        <Pressable
          accessibilityLabel="Select Female Hunter"
          accessibilityRole="radio"
          accessibilityState={{ selected: selectedGender === 'female' }}
          style={({ pressed }) => [
            styles.card,
            selectedGender === 'female' && styles.cardSelected,
            pressed && styles.pressedState,
          ]}
          onPress={() => handleSelectGender('female')}
        >
          <HunterFemaleIcon
            color={selectedGender === 'female' ? colors.purple.neon : '#8B8BA7'}
            size={72}
          />
          <Text style={[styles.cardLabel, selectedGender === 'female' && styles.cardLabelSelected]}>
            Female
          </Text>
        </Pressable>
      </View>

      {/* Spacer to push CTA cleanly to bottom */}
      <View style={styles.flexSpacer} />

      {/* Bottom CTA Button */}
      <View style={styles.ctaContainer}>
        <Button
          disabled={!selectedGender || isSaving}
          isLoading={isSaving}
          size="lg"
          style={styles.ctaBtn}
          onPress={handleConfirmAndContinue}
        >
          Preview →
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#060713',
    paddingHorizontal: 20,
  },
  topBar: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    minHeight: 48,
  },
  headerCenter: {
    alignItems: 'center',
    gap: 10,
  },
  stepCounter: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 12,
    color: '#C084FC',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  settingsBtn: {
    position: 'absolute',
    right: 0,
    top: 4,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleSection: {
    alignItems: 'center',
    marginTop: 36,
    marginBottom: 8,
  },
  title: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 32,
    color: '#FFFFFF',
    textAlign: 'center',
    letterSpacing: 0.5,
  },
  subtitle: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 16,
    color: '#94A3B8',
    textAlign: 'center',
    marginTop: 8,
  },
  cardsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 16,
    marginTop: 40,
    paddingHorizontal: 8,
  },
  card: {
    flex: 1,
    maxWidth: 156,
    aspectRatio: 0.96,
    backgroundColor: '#110D23',
    borderRadius: 20,
    borderWidth: 2,
    borderColor: 'rgba(139, 60, 247, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 18,
    paddingHorizontal: 12,
  },
  cardSelected: {
    borderColor: '#A855F7',
    backgroundColor: 'rgba(139, 60, 247, 0.16)',
    shadowColor: '#A855F7',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.7,
    shadowRadius: 14,
    elevation: 8,
  },
  cardLabel: {
    fontFamily: fontFamily.exo2.semiBold,
    fontSize: 16,
    color: '#9CA3C8',
    marginTop: 12,
    textAlign: 'center',
  },
  cardLabelSelected: {
    color: '#FFFFFF',
    fontFamily: fontFamily.exo2.bold,
  },
  flexSpacer: {
    flex: 1,
  },
  ctaContainer: {
    width: '100%',
    paddingBottom: 4,
  },
  ctaBtn: {
    borderRadius: 28,
  },
  pressedState: {
    opacity: 0.75,
  },
});
