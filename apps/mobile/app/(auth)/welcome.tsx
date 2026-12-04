/**
 * app/(auth)/welcome.tsx — Welcome / Splash Entry Screen
 *
 * Restored to the canonical design shown in the reference image:
 * - Pure deep black background (#000000)
 * - Large circular Real Leveling artwork with neon purple glow
 * - Headline: "Your real life." in white + "Gamified." in glowing purple
 * - Subtitle: 3 lines ("Build habits. Gain XP. Evolve / your Leveler. / Level up for real.")
 * - Large centered purple gradient "Begin Your Journey" button with purple glow
 * - Dark elevated "Continue with Google" button with official G logo
 * - "I already have an account" centered link
 * - Two-line legal disclaimer with purple accent links
 */
import { useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  Image,
  ScrollView,
  Pressable,
  ActivityIndicator,
} from 'react-native';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import Svg, { Path } from 'react-native-svg';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
  withSpring,
} from 'react-native-reanimated';
import { colors, fontFamily, motionDuration, springConfigs } from '@theme';
import { useGoogleAuth } from '@/features/auth/hooks/useGoogleAuth';
import { WELCOME_HERO_IMAGE } from '@/constants/welcomeHeroAsset';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

function GoogleIcon({ size = 20 }: { size?: number }) {
  return (
    <Svg height={size} viewBox="0 0 24 24" width={size}>
      <Path
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
        fill="#4285F4"
      />
      <Path
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        fill="#34A853"
      />
      <Path
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
        fill="#FBBC05"
      />
      <Path
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
        fill="#EA4335"
      />
    </Svg>
  );
}

export default function WelcomeScreen() {
  const insets = useSafeAreaInsets();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const { signInWithGoogle, isLoading: isGoogleLoading, error: googleError } = useGoogleAuth();

  // Entrance animations: hero is immediately visible (1) on mount, tagline and buttons cascade in
  const logoOpacity = useSharedValue(1);
  const logoTranslate = useSharedValue(0);
  const taglineOpacity = useSharedValue(0);
  const taglineTranslate = useSharedValue(12);
  const buttonsOpacity = useSharedValue(0);
  const buttonsTranslate = useSharedValue(16);

  // Press feedback scale for primary and google buttons
  const primaryScale = useSharedValue(1);
  const googleScale = useSharedValue(1);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/immutability
    taglineOpacity.value = withDelay(150, withTiming(1, { duration: motionDuration.normal }));
    // eslint-disable-next-line react-hooks/immutability
    taglineTranslate.value = withDelay(150, withTiming(0, { duration: motionDuration.normal }));

    // eslint-disable-next-line react-hooks/immutability
    buttonsOpacity.value = withDelay(300, withTiming(1, { duration: motionDuration.normal }));
    // eslint-disable-next-line react-hooks/immutability
    buttonsTranslate.value = withDelay(300, withTiming(0, { duration: motionDuration.normal }));
  }, [taglineOpacity, taglineTranslate, buttonsOpacity, buttonsTranslate]);

  const logoAnimStyle = useAnimatedStyle(() => ({
    opacity: logoOpacity.value,
    transform: [{ translateY: logoTranslate.value }],
  }));

  const taglineAnimStyle = useAnimatedStyle(() => ({
    opacity: taglineOpacity.value,
    transform: [{ translateY: taglineTranslate.value }],
  }));

  const buttonsAnimStyle = useAnimatedStyle(() => ({
    opacity: buttonsOpacity.value,
    transform: [{ translateY: buttonsTranslate.value }],
  }));

  const primaryBtnAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: primaryScale.value }],
  }));

  const googleBtnAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: googleScale.value }],
  }));

  const handlePrimaryPressIn = () => {
    // eslint-disable-next-line react-hooks/immutability
    primaryScale.value = withSpring(0.97, springConfigs.stiff);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const handlePrimaryPressOut = () => {
    // eslint-disable-next-line react-hooks/immutability
    primaryScale.value = withSpring(1, springConfigs.stiff);
  };

  const handleGooglePressIn = () => {
    // eslint-disable-next-line react-hooks/immutability
    googleScale.value = withSpring(0.97, springConfigs.stiff);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const handleGooglePressOut = () => {
    // eslint-disable-next-line react-hooks/immutability
    googleScale.value = withSpring(1, springConfigs.stiff);
  };

  // Strictly bounded responsive content width & hero size matching canonical proportions
  const contentWidth = Math.min(windowWidth - 48, 420);
  const heroSize = Math.floor(Math.min(contentWidth, windowHeight * 0.38, 346));

  return (
    <View style={styles.rootContainer}>
      <StatusBar style="light" />

      <ScrollView
        bounces={false}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: insets.top + 4,
            paddingBottom: Math.max(insets.bottom, 16) + 8,
          },
        ]}
        showsHorizontalScrollIndicator={false}
        showsVerticalScrollIndicator={false}
        style={styles.scrollView}
      >
        {/* ── Top Section: Hero & Headline ── */}
        <View style={[styles.topSection, { width: contentWidth }]}>
          {/* Circular Hero with Fixed Dimensions & Purple Neon Glow */}
          <Animated.View
            style={[styles.heroGlowWrapper, { width: heroSize, height: heroSize }, logoAnimStyle]}
          >
            <View
              style={[
                styles.heroImageContainer,
                { width: heroSize, height: heroSize, borderRadius: heroSize / 2 },
              ]}
            >
              <Image
                fadeDuration={0}
                resizeMode="contain"
                source={WELCOME_HERO_IMAGE}
                style={[styles.heroImage, { width: heroSize, height: heroSize }]}
              />
            </View>
          </Animated.View>

          {/* Headline & Subtitle */}
          <Animated.View style={[styles.textBlock, taglineAnimStyle]}>
            <Text allowFontScaling={false} style={styles.headline}>
              Your real life.
            </Text>
            <Text allowFontScaling={false} style={styles.headlineAccent}>
              Gamified.
            </Text>

            <Text allowFontScaling={false} style={styles.subtitle}>
              Build habits. Gain XP. Evolve{'\n'}
              your Leveler.{'\n'}
              Level up for real.
            </Text>
          </Animated.View>
        </View>

        {/* ── Bottom Section: Actions & Legal ── */}
        <Animated.View style={[styles.bottomSection, { width: contentWidth }, buttonsAnimStyle]}>
          {googleError ? (
            <View style={styles.errorBanner}>
              <Text allowFontScaling={false} style={styles.errorBannerText}>
                {googleError}
              </Text>
            </View>
          ) : null}

          {/* Primary CTA: "Begin Your Journey" */}
          <AnimatedPressable
            accessibilityRole="button"
            style={[styles.primaryButtonWrapper, primaryBtnAnimStyle]}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              router.push('/(auth)/register');
            }}
            onPressIn={handlePrimaryPressIn}
            onPressOut={handlePrimaryPressOut}
          >
            <LinearGradient
              colors={['#7C3AED', '#6D28D9']}
              end={{ x: 1, y: 1 }}
              start={{ x: 0, y: 0 }}
              style={styles.primaryButtonGradient}
            >
              <Text allowFontScaling={false} style={styles.primaryButtonText}>
                Begin Your Journey
              </Text>
            </LinearGradient>
          </AnimatedPressable>

          {/* Google OAuth Button */}
          <AnimatedPressable
            accessibilityLabel="Continue with Google"
            accessibilityRole="button"
            disabled={isGoogleLoading}
            style={[
              styles.googleButton,
              googleBtnAnimStyle,
              isGoogleLoading && styles.googleButtonDisabled,
            ]}
            onPress={signInWithGoogle}
            onPressIn={handleGooglePressIn}
            onPressOut={handleGooglePressOut}
          >
            {isGoogleLoading ? (
              <ActivityIndicator color={colors.purple[400]} size="small" />
            ) : (
              <View style={styles.googleContentRow}>
                <View style={styles.googleIconContainer}>
                  <GoogleIcon size={20} />
                </View>
                <Text allowFontScaling={false} style={styles.googleButtonText}>
                  Continue with Google
                </Text>
              </View>
            )}
          </AnimatedPressable>

          {/* "I already have an account" */}
          <Pressable
            accessibilityRole="button"
            style={styles.loginLink}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.push('/(auth)/login');
            }}
          >
            <Text allowFontScaling={false} style={styles.loginLinkText}>
              I already have an account
            </Text>
          </Pressable>

          {/* Legal Disclaimer */}
          <View style={styles.legalContainer}>
            <Text allowFontScaling={false} style={styles.legalLine}>
              By continuing, you agree to our{' '}
              <Text style={styles.legalHighlight} onPress={() => router.push('/legal/terms')}>
                Terms &
              </Text>
            </Text>
            <Text allowFontScaling={false} style={styles.legalLine}>
              <Text style={styles.legalHighlight} onPress={() => router.push('/legal/terms')}>
                Conditions
              </Text>{' '}
              and{' '}
              <Text style={styles.legalHighlight} onPress={() => router.push('/legal/privacy')}>
                Privacy Policy
              </Text>
              .
            </Text>
          </View>
        </Animated.View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  rootContainer: {
    flex: 1,
    width: '100%',
    backgroundColor: '#000000',
    overflow: 'hidden',
  },
  scrollView: {
    flex: 1,
    width: '100%',
  },
  scrollContent: {
    flexGrow: 1,
    width: '100%',
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    backgroundColor: '#000000',
  },
  topSection: {
    alignItems: 'center',
    alignSelf: 'center',
  },
  heroGlowWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
    alignSelf: 'center',
  },
  heroImageContainer: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroImage: {
    backgroundColor: 'transparent',
  },
  textBlock: {
    alignItems: 'center',
    width: '100%',
    alignSelf: 'center',
  },
  headline: {
    fontSize: 34,
    lineHeight: 40,
    fontFamily: fontFamily.exo2.bold,
    color: '#FFFFFF',
    textAlign: 'center',
    letterSpacing: -0.5,
    width: '100%',
  },
  headlineAccent: {
    fontSize: 34,
    lineHeight: 40,
    fontFamily: fontFamily.exo2.bold,
    color: '#8B5CF6',
    textAlign: 'center',
    letterSpacing: -0.5,
    marginBottom: 16,
    textShadowColor: 'rgba(139, 92, 246, 0.55)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 10,
    width: '100%',
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 23,
    fontFamily: fontFamily.inter.regular,
    color: '#9CA3AF',
    textAlign: 'center',
    marginBottom: 18,
    width: '100%',
    alignSelf: 'center',
  },
  bottomSection: {
    alignItems: 'center',
    alignSelf: 'center',
    paddingTop: 4,
  },
  errorBanner: {
    width: '100%',
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.semantic.danger,
    marginBottom: 8,
  },
  errorBannerText: {
    color: colors.semantic.danger,
    fontFamily: fontFamily.inter.regular,
    fontSize: 13,
    textAlign: 'center',
  },
  primaryButtonWrapper: {
    width: '100%',
    height: 56,
    borderRadius: 18,
    shadowColor: '#7C3AED',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.55,
    shadowRadius: 16,
    elevation: 8,
    marginBottom: 12,
    alignSelf: 'center',
  },
  primaryButtonGradient: {
    width: '100%',
    height: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontFamily: fontFamily.exo2.bold,
    fontSize: 18,
    letterSpacing: 0.3,
    textAlign: 'center',
    textAlignVertical: 'center',
    includeFontPadding: false,
  },
  googleButton: {
    width: '100%',
    height: 56,
    borderRadius: 18,
    backgroundColor: '#111116',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    alignSelf: 'center',
  },
  googleButtonDisabled: {
    opacity: 0.45,
  },
  googleContentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  googleIconContainer: {
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  googleButtonText: {
    color: '#FFFFFF',
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 15.5,
    textAlign: 'center',
    textAlignVertical: 'center',
    includeFontPadding: false,
  },
  loginLink: {
    width: '100%',
    paddingVertical: 8,
    paddingHorizontal: 16,
    marginTop: 22,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  loginLinkText: {
    color: '#F1F5F9',
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 15.5,
    textAlign: 'center',
    width: '100%',
  },
  legalContainer: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginTop: 28,
  },
  legalLine: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 12,
    lineHeight: 18,
    color: '#6B7280',
    textAlign: 'center',
  },
  legalHighlight: {
    color: '#A855F7',
    fontFamily: fontFamily.inter.semiBold,
  },
});
