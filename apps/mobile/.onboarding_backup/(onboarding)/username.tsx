/* eslint-disable react-hooks/exhaustive-deps */
/**
 * app/(onboarding)/username.tsx — Step 1: Choose Your Hunter Name
 *
 * Premium production redesign matching the REAL LEVELING visual direction:
 * - Immersive dark fantasy background with hooded hunter & purple moon
 * - Top header with Squircle Back button, 6-step progress indicator, and Settings button
 * - Form card with subtle purple glass border, glowing focus states, and input icons
 * - Name Guidelines card matching actual backend validation rules
 * - Full-width glowing purple pill confirm button
 * - Real Supabase uniqueness checking and profile update
 */
import { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Pressable,
  TextInput,
  Image,
  StatusBar as RNStatusBar,
  Alert,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useOnboardingStore, useAuthStore } from '@store';
import { supabase } from '@lib/supabase';
import { fontFamily } from '@theme';

const USERNAME_REGEX = /^[a-zA-Z0-9_]{3,20}$/;

export default function UsernameScreen() {
  const insets = useSafeAreaInsets();
  const { username, displayName, setUsername, setDisplayName } = useOnboardingStore();

  const [enteredUsername, setEnteredUsername] = useState(username || '');
  const [enteredDisplayName, setEnteredDisplayName] = useState(displayName || '');
  const [isUsernameFocused, setIsUsernameFocused] = useState(false);
  const [isDisplayNameFocused, setIsDisplayNameFocused] = useState(false);
  const [usernameError, setUsernameError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const usernameInputRef = useRef<TextInput>(null);
  const displayNameInputRef = useRef<TextInput>(null);

  // Configure Android status bar: Translucent edge-to-edge WITHOUT hiding
  // Hiding status bar breaks Android soft keyboard (InputMethodManager)
  useEffect(() => {
    if (Platform.OS === 'android') {
      RNStatusBar.setTranslucent(true);
      RNStatusBar.setBackgroundColor('transparent');
    }
  }, []);

  // Pre-fill existing username / displayName from Supabase backend if available
  useEffect(() => {
    let isMounted = true;
    const fetchBackendProfile = async () => {
      try {
        const user = useAuthStore.getState().user;
        if (user?.id) {
          const { data, error } = await supabase
            .from('profiles')
            .select('username, display_name')
            .eq('id', user.id)
            .maybeSingle();

          if (data && !error && isMounted) {
            // If backend already has a saved username (not empty) and local state is empty
            if (data.username && !enteredUsername) {
              setEnteredUsername(data.username);
            }
            if (data.display_name && !enteredDisplayName) {
              setEnteredDisplayName(data.display_name);
            }
          }
        }
      } catch (err) {
        console.warn('[Onboarding] Error loading backend profile:', err);
      }
    };
    fetchBackendProfile();
    return () => {
      isMounted = false;
    };
  }, []);

  const validateUsername = (value: string): string | null => {
    if (!value || value.length < 3) {
      return 'Username must be at least 3 characters.';
    }
    if (value.length > 20) {
      return 'Username must be at most 20 characters.';
    }
    if (!USERNAME_REGEX.test(value)) {
      return 'Letters, numbers, and underscores only.';
    }
    return null;
  };

  const handleUsernameChange = (value: string) => {
    setEnteredUsername(value);
    if (usernameError) {
      setUsernameError(null);
    }
  };

  const handleDisplayNameChange = (value: string) => {
    setEnteredDisplayName(value);
  };

  const handleConfirm = async () => {
    const cleanUsername = enteredUsername.trim().toLowerCase();
    const cleanDisplayName = enteredDisplayName.trim();

    // 1. Client format validation
    const validationError = validateUsername(cleanUsername);
    if (validationError) {
      setUsernameError(validationError);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }

    setIsLoading(true);
    setUsernameError(null);

    try {
      const user = useAuthStore.getState().user;
      const userId = user?.id;

      // 2. Authoritative Database Uniqueness check via Supabase
      let query = supabase
        .from('profiles')
        .select('id', { count: 'exact', head: true })
        .eq('username', cleanUsername);

      if (userId) {
        query = query.neq('id', userId);
      }

      const { count, error: checkError } = await query;
      if (checkError) {
        console.warn('[Onboarding] Error verifying username availability:', checkError.message);
      }

      if (count && count > 0) {
        setUsernameError('This username is already taken. Try another.');
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        setIsLoading(false);
        return;
      }

      // 3. Save / Update User Profile in Supabase (UPSERT ensures row is created or updated)
      if (userId) {
        const { error: upsertError } = await supabase.from('profiles').upsert(
          {
            id: userId,
            username: cleanUsername,
            display_name: cleanDisplayName || cleanUsername,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'id' },
        );

        if (upsertError) {
          console.warn('[Onboarding] Profile upsert error:', upsertError.message);
          // If Supabase unique constraint violation (code 23505)
          if (upsertError.code === '23505') {
            setUsernameError('This username is already taken. Try another.');
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            setIsLoading(false);
            return;
          }
        }

        // Also sync auth metadata
        try {
          await supabase.auth.updateUser({
            data: {
              username: cleanUsername,
              display_name: cleanDisplayName || cleanUsername,
            },
          });
        } catch (authErr) {
          console.warn('[Onboarding] Auth metadata sync warning:', authErr);
        }
      }

      // 4. Persist in Zustand/MMKV Onboarding Store
      setUsername(cleanUsername);
      setDisplayName(cleanDisplayName);

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

      // 5. Progress cleanly to Step 2 (Avatar Selection)
      router.push('/(onboarding)/avatar');
    } catch (err) {
      console.error('[Onboarding] Unexpected error during username confirmation:', err);
      setUsernameError('Unable to confirm username. Please try again.');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleBack = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(auth)/welcome');
    }
  };

  const handleSettings = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    Alert.alert(
      'Hunter Onboarding',
      'Step 1: Identity Creation\n\nNeed assistance? You can restart or sign in with another account.',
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

  const isFormValid = enteredUsername.trim().length >= 3;

  return (
    <View style={styles.root}>
      <StatusBar style="light" />

      {/* Atmospheric Background Hunter Artwork */}
      <View pointerEvents="none" style={styles.bgImageContainer}>
        <Image
          resizeMode="cover"
          source={require('../../assets/images/onboarding_hunter_bg.jpg')}
          style={styles.bgImage}
        />
        <LinearGradient
          colors={[
            'rgba(9, 6, 20, 0.2)',
            'rgba(9, 6, 20, 0.45)',
            'rgba(9, 6, 20, 0.85)',
            '#090614',
          ]}
          locations={[0, 0.35, 0.7, 1]}
          style={StyleSheet.absoluteFill}
        />
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardView}
      >
        {/* Top Header: Back, 6-Step Indicator, Settings */}
        <View style={[styles.topHeader, { paddingTop: Math.max(insets.top, 14) + 4 }]}>
          <Pressable
            accessibilityLabel="Go back"
            accessibilityRole="button"
            style={({ pressed }) => [styles.headerSquircle, pressed && styles.pressedState]}
            onPress={handleBack}
          >
            <Ionicons color="#E2E8F0" name="chevron-back" size={20} />
          </Pressable>

          {/* 6-Step Stepper (Step 1 active capsule, 5 inactive dots) */}
          <View style={styles.stepperRow}>
            <View style={styles.stepCapsuleActive} />
            <View style={styles.stepDotInactive} />
            <View style={styles.stepDotInactive} />
            <View style={styles.stepDotInactive} />
            <View style={styles.stepDotInactive} />
            <View style={styles.stepDotInactive} />
          </View>

          <Pressable
            accessibilityLabel="Settings"
            accessibilityRole="button"
            style={({ pressed }) => [styles.headerSquircle, pressed && styles.pressedState]}
            onPress={handleSettings}
          >
            <Ionicons color="#E2E8F0" name="settings-outline" size={19} />
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom, 16) + 16 },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Hero & Motto Section */}
          <View style={styles.heroSection}>
            {/* Left Column: Step & Title */}
            <View style={styles.titleColumn}>
              <Text style={styles.stepTag}>STEP 1 OF 6</Text>
              <Text style={styles.titleLine1}>Choose Your</Text>
              <Text style={styles.titleLine2}>Hunter Name</Text>
              <Text style={styles.subtitle}>
                This is your identity in the Hunter World. Choose wisely, it cannot be changed
                easily.
              </Text>
            </View>

            {/* Right Column: Subtle Vertical Mottos matching reference image */}
            <View pointerEvents="none" style={styles.mottoColumn}>
              <View style={styles.topMottoBox}>
                <Text style={styles.mottoText}>DISCIPLINE</Text>
                <Text style={styles.mottoText}>BUILDS</Text>
                <Text style={styles.mottoText}>STRONGER</Text>
                <Text style={styles.mottoText}>HUNTERS</Text>
                <View style={styles.mottoUnderline} />
              </View>

              <View style={styles.bottomMottoBox}>
                <Text style={styles.mottoText}>SAME</Text>
                <Text style={styles.mottoText}>YOU</Text>
                <Text style={styles.mottoText}>HIGHER</Text>
                <Text style={styles.mottoText}>LEVELS</Text>
              </View>
            </View>
          </View>

          {/* Form Container Card */}
          <View style={styles.cardContainer}>
            {/* Username Field */}
            <View style={styles.fieldGroup}>
              <Text style={styles.inputLabel}>Username</Text>
              <Pressable
                accessibilityLabel="Enter username input container"
                accessibilityRole="button"
                style={[
                  styles.inputWrapper,
                  isUsernameFocused && styles.inputWrapperFocused,
                  Boolean(usernameError) && styles.inputWrapperError,
                ]}
                onPress={() => usernameInputRef.current?.focus()}
              >
                <Feather
                  color={
                    Boolean(usernameError) ? '#F87171' : isUsernameFocused ? '#C084FC' : '#94A3B8'
                  }
                  name="user"
                  size={18}
                  style={styles.inputIcon}
                />
                <TextInput
                  ref={usernameInputRef}
                  autoCapitalize="none"
                  autoCorrect={false}
                  cursorColor="#C084FC"
                  editable={!isLoading}
                  maxLength={20}
                  placeholder="Enter your username"
                  placeholderTextColor="#64748B"
                  returnKeyType="next"
                  selectionColor="rgba(192, 132, 252, 0.4)"
                  style={styles.textInput}
                  testID="username-input"
                  value={enteredUsername}
                  onBlur={() => setIsUsernameFocused(false)}
                  onChangeText={handleUsernameChange}
                  onFocus={() => setIsUsernameFocused(true)}
                  onSubmitEditing={() => displayNameInputRef.current?.focus()}
                />
              </Pressable>

              {Boolean(usernameError) && (
                <View style={styles.errorRow}>
                  <Ionicons color="#F87171" name="alert-circle" size={14} />
                  <Text style={styles.errorText}>{usernameError}</Text>
                </View>
              )}
            </View>

            {/* Display Name Field */}
            <View style={[styles.fieldGroup, { marginTop: 16 }]}>
              <Text style={styles.inputLabel}>Display Name (optional)</Text>
              <Pressable
                accessibilityLabel="Enter display name input container"
                accessibilityRole="button"
                style={[styles.inputWrapper, isDisplayNameFocused && styles.inputWrapperFocused]}
                onPress={() => displayNameInputRef.current?.focus()}
              >
                <Feather
                  color={isDisplayNameFocused ? '#C084FC' : '#94A3B8'}
                  name="edit-2"
                  size={18}
                  style={styles.inputIcon}
                />
                <TextInput
                  ref={displayNameInputRef}
                  autoCapitalize="words"
                  autoCorrect={false}
                  cursorColor="#C084FC"
                  editable={!isLoading}
                  maxLength={30}
                  placeholder="How should we call you?"
                  placeholderTextColor="#64748B"
                  returnKeyType="done"
                  selectionColor="rgba(192, 132, 252, 0.4)"
                  style={styles.textInput}
                  testID="displayname-input"
                  value={enteredDisplayName}
                  onBlur={() => setIsDisplayNameFocused(false)}
                  onChangeText={handleDisplayNameChange}
                  onFocus={() => setIsDisplayNameFocused(true)}
                  onSubmitEditing={handleConfirm}
                />
              </Pressable>
            </View>

            {/* Name Guidelines Card */}
            <View style={styles.guidelinesCard}>
              <View style={styles.guidelinesHeader}>
                <View style={styles.bulbIconBox}>
                  <Feather color="#C084FC" name="zap" size={17} />
                </View>
                <Text style={styles.guidelinesTitle}>Name Guidelines</Text>
              </View>

              <View style={styles.guidelinesList}>
                <View style={styles.guidelineRow}>
                  <Ionicons color="#A855F7" name="checkmark-circle" size={16} />
                  <Text style={styles.guidelineText}>3–20 characters</Text>
                </View>

                <View style={styles.guidelineRow}>
                  <Ionicons color="#A855F7" name="checkmark-circle" size={16} />
                  <Text style={styles.guidelineText}>Letters, numbers, and underscores only</Text>
                </View>

                <View style={styles.guidelineRow}>
                  <Ionicons color="#A855F7" name="checkmark-circle" size={16} />
                  <Text style={styles.guidelineText}>Unique across all Hunters</Text>
                </View>
              </View>
            </View>
          </View>

          {/* Confirm Button */}
          <Pressable
            accessibilityLabel="Confirm Hunter Name"
            accessibilityRole="button"
            disabled={!isFormValid || isLoading}
            style={({ pressed }) => [
              styles.buttonContainer,
              (!isFormValid || isLoading) && styles.buttonDisabled,
              pressed && styles.buttonPressed,
            ]}
            testID="username-continue-btn"
            onPress={handleConfirm}
          >
            <LinearGradient
              colors={
                isFormValid && !isLoading
                  ? ['#8B5CF6', '#7C3AED', '#6D28D9']
                  : ['#3A2C59', '#30224A', '#261B3B']
              }
              end={{ x: 1, y: 1 }}
              start={{ x: 0, y: 0 }}
              style={styles.gradientButton}
            >
              {isLoading ? (
                <View style={styles.buttonInner}>
                  <ActivityIndicator color="#FFFFFF" size="small" />
                  <Text style={styles.buttonText}>Verifying Hunter…</Text>
                </View>
              ) : (
                <View style={styles.buttonInner}>
                  <Text style={styles.buttonText}>Confirm Hunter Name</Text>
                  <Feather color="#FFFFFF" name="arrow-right" size={18} style={styles.arrowIcon} />
                </View>
              )}
            </LinearGradient>
          </Pressable>

          {/* Footer Motto */}
          <View style={styles.footerRow}>
            <View style={styles.footerLine} />
            <Text style={styles.footerText}>A STRONGER YOU AWAITS</Text>
            <View style={styles.footerLine} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#090614',
  },
  bgImageContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 480,
    overflow: 'hidden',
  },
  bgImage: {
    width: '100%',
    height: '100%',
  },
  keyboardView: {
    flex: 1,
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
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: 'rgba(21, 15, 38, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(168, 85, 247, 0.28)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
  },
  pressedState: {
    opacity: 0.75,
    transform: [{ scale: 0.96 }],
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stepCapsuleActive: {
    width: 24,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#A855F7',
    shadowColor: '#A855F7',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 6,
  },
  stepDotInactive: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(168, 85, 247, 0.22)',
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  heroSection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
    marginBottom: 18,
    minHeight: 180,
  },
  titleColumn: {
    flex: 1,
    paddingRight: 10,
    justifyContent: 'flex-start',
  },
  stepTag: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 11.5,
    color: '#A855F7',
    letterSpacing: 1.8,
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  titleLine1: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 32,
    color: '#FFFFFF',
    lineHeight: 38,
    letterSpacing: -0.5,
  },
  titleLine2: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 32,
    color: '#C084FC',
    lineHeight: 38,
    letterSpacing: -0.5,
    marginBottom: 10,
  },
  subtitle: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 13.5,
    color: '#94A3B8',
    lineHeight: 20,
    maxWidth: '92%',
  },
  mottoColumn: {
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingTop: 10,
    paddingBottom: 4,
    width: 90,
  },
  topMottoBox: {
    alignItems: 'flex-end',
  },
  bottomMottoBox: {
    alignItems: 'flex-end',
  },
  mottoText: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 8.5,
    color: 'rgba(192, 132, 252, 0.45)',
    letterSpacing: 1.2,
    lineHeight: 12.5,
    textAlign: 'right',
  },
  mottoUnderline: {
    width: 18,
    height: 1.5,
    backgroundColor: 'rgba(192, 132, 252, 0.35)',
    marginTop: 4,
  },
  cardContainer: {
    backgroundColor: 'rgba(16, 11, 32, 0.82)',
    borderWidth: 1,
    borderColor: 'rgba(168, 85, 247, 0.32)',
    borderRadius: 24,
    padding: 18,
    shadowColor: '#A855F7',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 20,
  },
  fieldGroup: {
    width: '100%',
  },
  inputLabel: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 14,
    color: '#F1F5F9',
    marginBottom: 8,
  },
  inputWrapper: {
    height: 52,
    borderRadius: 14,
    backgroundColor: 'rgba(24, 17, 48, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(168, 85, 247, 0.22)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
  },
  inputWrapperFocused: {
    borderColor: '#A855F7',
    backgroundColor: 'rgba(32, 22, 64, 0.95)',
    shadowColor: '#A855F7',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
  },
  inputWrapperError: {
    borderColor: '#EF4444',
  },
  inputIcon: {
    marginRight: 10,
  },
  textInput: {
    flex: 1,
    height: '100%',
    fontFamily: fontFamily.inter.regular,
    fontSize: 15,
    color: '#FFFFFF',
    paddingVertical: Platform.OS === 'ios' ? 0 : 4,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
    paddingHorizontal: 4,
  },
  errorText: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 12,
    color: '#F87171',
  },
  guidelinesCard: {
    marginTop: 18,
    borderRadius: 16,
    backgroundColor: 'rgba(26, 18, 52, 0.75)',
    borderWidth: 1,
    borderColor: 'rgba(168, 85, 247, 0.25)',
    padding: 14,
  },
  guidelinesHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  bulbIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: 'rgba(168, 85, 247, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(168, 85, 247, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  guidelinesTitle: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 14,
    color: '#C084FC',
  },
  guidelinesList: {
    gap: 8,
  },
  guidelineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  guidelineText: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 12.5,
    color: '#CBD5E1',
  },
  buttonContainer: {
    marginTop: 22,
    borderRadius: 9999,
    shadowColor: '#A855F7',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.45,
    shadowRadius: 18,
    elevation: 8,
  },
  buttonDisabled: {
    shadowOpacity: 0,
    elevation: 0,
    opacity: 0.65,
  },
  buttonPressed: {
    transform: [{ scale: 0.985 }],
    opacity: 0.9,
  },
  gradientButton: {
    height: 54,
    borderRadius: 9999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  buttonInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 15.5,
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  arrowIcon: {
    marginLeft: 8,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    marginTop: 20,
  },
  footerLine: {
    flex: 1,
    height: 1,
    backgroundColor: 'rgba(148, 163, 184, 0.18)',
    maxWidth: 60,
  },
  footerText: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 10.5,
    color: 'rgba(148, 163, 184, 0.45)',
    letterSpacing: 1.8,
    textTransform: 'uppercase',
  },
});
