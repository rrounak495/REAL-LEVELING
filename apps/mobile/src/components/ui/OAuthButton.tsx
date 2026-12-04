/**
 * src/components/ui/OAuthButton.tsx
 *
 * OAuth sign-in buttons for Google and Apple.
 * Styled to feel premium but platform-correct.
 *
 * Note: Apple Sign In is required on iOS for apps offering other social logins.
 * For Android MVP, only Google is required; Apple is shown but can be
 * hidden with `platform="android"` prop.
 */
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  ActivityIndicator,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { colors, fontFamily, radius, springConfigs } from '@theme';

type OAuthProvider = 'google' | 'apple';

interface OAuthButtonProps {
  provider: OAuthProvider;
  onPress: () => void;
  isLoading?: boolean;
  style?: StyleProp<ViewStyle>;
}

function GoogleLogo({ size = 20 }: { size?: number }) {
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

const PROVIDER_CONFIG: Record<
  OAuthProvider,
  { label: string; bg: string; border: string; textColor: string }
> = {
  google: {
    label: 'Continue with Google',
    bg: '#13111C',
    border: 'rgba(255,255,255,0.15)',
    textColor: colors.text.primary,
  },
  apple: {
    label: 'Continue with Apple',
    bg: '#13111C',
    border: 'rgba(255,255,255,0.15)',
    textColor: colors.text.primary,
  },
};

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function OAuthButton({ provider, onPress, isLoading = false, style }: OAuthButtonProps) {
  const config = PROVIDER_CONFIG[provider];
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <AnimatedPressable
      accessibilityLabel={config.label}
      accessibilityRole="button"
      disabled={isLoading}
      style={[
        animatedStyle,
        styles.button,
        { backgroundColor: config.bg, borderColor: config.border },
        isLoading && styles.disabled,
        style,
      ]}
      onPress={onPress}
      onPressIn={() => {
        // eslint-disable-next-line react-hooks/immutability
        scale.value = withSpring(0.97, springConfigs.stiff);
      }}
      onPressOut={() => {
        // eslint-disable-next-line react-hooks/immutability
        scale.value = withSpring(1, springConfigs.stiff);
      }}
    >
      {isLoading ? (
        <ActivityIndicator color={colors.purple[400]} size="small" />
      ) : (
        <>
          <View style={styles.iconContainer}>
            {provider === 'google' ? <GoogleLogo size={20} /> : null}
          </View>
          <Text style={[styles.label, { color: config.textColor }]}>{config.label}</Text>
        </>
      )}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 54,
    borderRadius: radius.lg,
    borderWidth: 1,
    gap: 12,
  },
  iconContainer: {
    width: 22,
    alignItems: 'center',
  },
  iconText: {
    fontSize: 17,
    fontFamily: fontFamily.exo2.bold,
  },
  label: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 15,
  },
  disabled: {
    opacity: 0.45,
  },
});
