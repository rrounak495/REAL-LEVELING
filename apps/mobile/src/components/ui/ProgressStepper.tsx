/* eslint-disable react-hooks/immutability */
/**
 * src/components/ui/ProgressStepper.tsx
 *
 * Visual step progress indicator for multi-step flows (onboarding).
 * Renders a row of dots/bars — filled for completed, pulsing for active, dim for future.
 */
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  withSequence,
} from 'react-native-reanimated';
import { useEffect } from 'react';
import { motionDuration } from '@theme';

interface ProgressStepperProps {
  totalSteps: number;
  currentStep: number;
}

function StepDot({ state }: { state: 'done' | 'active' | 'future' }) {
  const opacity = useSharedValue(1);

  useEffect(() => {
    if (state === 'active') {
      opacity.value = withRepeat(
        withSequence(
          withTiming(0.4, { duration: motionDuration.slow }),
          withTiming(1, { duration: motionDuration.slow }),
        ),
        -1,
        false,
      );
    } else {
      opacity.value = 1;
    }
  }, [state, opacity]);

  const animStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));

  const dotStyle =
    state === 'done' ? styles.done : state === 'active' ? styles.active : styles.future;

  const sizeStyle = state === 'active' ? styles.activeLarge : styles.small;

  return <Animated.View style={[styles.dot, dotStyle, sizeStyle, animStyle]} />;
}

export function ProgressStepper({ totalSteps, currentStep }: ProgressStepperProps) {
  return (
    <View accessibilityLabel={`Step ${currentStep + 1} of ${totalSteps}`} style={styles.container}>
      {Array.from({ length: totalSteps }).map((_, i) => {
        const state = i < currentStep ? 'done' : i === currentStep ? 'active' : 'future';
        return <StepDot key={i} state={state} />;
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  dot: {
    borderRadius: 999,
  },
  small: {
    width: 8,
    height: 8,
  },
  activeLarge: {
    width: 28,
    height: 9,
    borderRadius: 5,
  },
  done: {
    backgroundColor: '#8B5CF6',
  },
  active: {
    backgroundColor: '#A855F7',
    shadowColor: '#8B5CF6',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.85,
    shadowRadius: 10,
    elevation: 6,
  },
  future: {
    backgroundColor: 'rgba(35, 29, 69, 0.8)',
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.35)',
  },
});
