/* eslint-disable react-hooks/immutability */
import React, { useEffect, useRef, useCallback, useState } from 'react';
import { StyleSheet, View, Image, Text, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  useAnimatedReaction,
  withTiming,
  withRepeat,
  Easing,
  runOnJS,
  cancelAnimation,
} from 'react-native-reanimated';
import * as SplashScreen from 'expo-splash-screen';

// Clean artwork without static loading bar
const SPLASH_CLEAN_ARTWORK = require('../../../assets/splash/splash-screen-clean.png');

const ARTWORK_WIDTH = 941;
const ARTWORK_HEIGHT = 1672;

const MINIMUM_DISPLAY_MS = 5000;
const PROGRESS_TO_99_MS = 4800;
const HARD_TIMEOUT_MS = 15000;

export interface AnimatedSplashProps {
  fontsReady: boolean;
  isInitialized: boolean;
  onFinish: () => void;
}

export function AnimatedSplash({ fontsReady, isInitialized, onFinish }: AnimatedSplashProps) {
  const { width, height } = useWindowDimensions();

  // Contain artwork without stretching or cropping logo, tagline, or "By Real Leveling Labs"
  const scaleContain = Math.min(width / ARTWORK_WIDTH, height / ARTWORK_HEIGHT);
  const imgWidth = ARTWORK_WIDTH * scaleContain;
  const imgHeight = ARTWORK_HEIGHT * scaleContain;
  const imgLeft = (width - imgWidth) / 2;
  const imgTop = (height - imgHeight) / 2;

  // Progress bar geometry positioned strictly relative to displayed image bounds
  const barLeft = imgWidth * 0.193;
  const barTop = imgHeight * 0.76;
  const barWidth = imgWidth * 0.61;
  const barHeight = Math.max(8, imgHeight * 0.023);
  const barRadius = barHeight / 2;
  const barBorderWidth = Math.max(1.2, barHeight * 0.09);

  // Loading label positioned centered below the bar (~80% of displayed image height)
  const labelTop = imgHeight * 0.8;
  const labelFontSize = Math.max(13, Math.min(17, Math.round(imgWidth * 0.037)));

  const entranceTriggeredRef = useRef(false);
  const startTimeRef = useRef<number | null>(null);
  const hasCompletedRef = useRef(false);
  const isFinishingRef = useRef(false);
  const fallbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const completionPauseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onFinishRef = useRef(onFinish);

  useEffect(() => {
    onFinishRef.current = onFinish;
  }, [onFinish]);

  const [isEntranceActive, setIsEntranceActive] = useState(false);
  const [displayPercent, setDisplayPercent] = useState(1);

  // Reanimated Shared Values
  // Start containerOpacity at 1 beneath the native splash so hiding native splash reveals the artwork with zero flash.
  const containerOpacity = useSharedValue(1);
  const progressValue = useSharedValue(0.01);
  const shimmerProgress = useSharedValue(0);

  const updatePercentFromUI = useCallback((nextPercent: number) => {
    setDisplayPercent((prev) => (prev === nextPercent ? prev : nextPercent));
  }, []);

  useAnimatedReaction(
    () => Math.min(100, Math.max(1, Math.round(progressValue.value * 100))),
    (nextPercent, prevPercent) => {
      if (nextPercent !== prevPercent) {
        runOnJS(updatePercentFromUI)(nextPercent);
      }
    },
    [updatePercentFromUI],
  );

  // Reveal animated splash only after the clean artwork image has finished decoding
  const triggerEntrance = useCallback(() => {
    if (entranceTriggeredRef.current) return;
    entranceTriggeredRef.current = true;
    if (fallbackTimerRef.current) {
      clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
    startTimeRef.current = Date.now();
    setIsEntranceActive(true);

    SplashScreen.hideAsync().catch(() => {
      // Native splash already hidden
    });

    // Smoothly progress from 1% -> 99% over 4.8s, holding cleanly at 99% until >= 5s and initialized
    progressValue.value = withTiming(0.99, {
      duration: PROGRESS_TO_99_MS,
      easing: Easing.bezier(0.22, 0.61, 0.36, 1),
    });

    shimmerProgress.value = withRepeat(
      withTiming(1, { duration: 1350, easing: Easing.linear }),
      -1,
      false,
    );
  }, [progressValue, shimmerProgress]);

  // Safety fallback if native onLoad takes too long (prevents native splash deadlock)
  useEffect(() => {
    fallbackTimerRef.current = setTimeout(() => {
      triggerEntrance();
    }, 800);
    return () => {
      if (fallbackTimerRef.current) {
        clearTimeout(fallbackTimerRef.current);
        fallbackTimerRef.current = null;
      }
    };
  }, [triggerEntrance]);

  const onFinishSafely = useCallback(() => {
    if (isFinishingRef.current) return;
    isFinishingRef.current = true;
    onFinishRef.current();
  }, []);

  const executeExit = useCallback(() => {
    cancelAnimation(shimmerProgress);
    containerOpacity.value = withTiming(
      0,
      {
        duration: 260,
        easing: Easing.out(Easing.quad),
      },
      (finished) => {
        if (finished) {
          runOnJS(onFinishSafely)();
        }
      },
    );
  }, [containerOpacity, shimmerProgress, onFinishSafely]);

  const pauseAt100ThenExit = useCallback(() => {
    setDisplayPercent(100);
    if (completionPauseTimerRef.current) {
      clearTimeout(completionPauseTimerRef.current);
    }
    completionPauseTimerRef.current = setTimeout(() => {
      executeExit();
    }, 180);
  }, [executeExit]);

  // Coordinate >= 5s duration, 99% hold until fonts+auth initialized, and 15s hard timeout
  useEffect(() => {
    if (!isEntranceActive) return undefined;

    let minDurationTimer: ReturnType<typeof setTimeout> | undefined;
    let hardTimeoutTimer: ReturnType<typeof setTimeout> | undefined;

    const completeSplash = () => {
      if (hasCompletedRef.current) return;
      hasCompletedRef.current = true;
      if (minDurationTimer) clearTimeout(minDurationTimer);
      if (hardTimeoutTimer) clearTimeout(hardTimeoutTimer);

      progressValue.value = withTiming(
        1.0,
        { duration: 220, easing: Easing.out(Easing.quad) },
        (finished) => {
          if (finished) {
            runOnJS(pauseAt100ThenExit)();
          }
        },
      );
    };

    const elapsed = Date.now() - (startTimeRef.current ?? Date.now());

    if (fontsReady && isInitialized) {
      const remainingMinMs = Math.max(0, MINIMUM_DISPLAY_MS - elapsed);
      minDurationTimer = setTimeout(completeSplash, remainingMinMs);
    }

    const remainingHardMs = Math.max(0, HARD_TIMEOUT_MS - elapsed);
    hardTimeoutTimer = setTimeout(completeSplash, remainingHardMs);

    return () => {
      if (minDurationTimer) clearTimeout(minDurationTimer);
      if (hardTimeoutTimer) clearTimeout(hardTimeoutTimer);
    };
  }, [isEntranceActive, fontsReady, isInitialized, progressValue, pauseAt100ThenExit]);

  // Clean up all timers and Reanimated worklets on unmount
  useEffect(() => {
    return () => {
      if (completionPauseTimerRef.current) {
        clearTimeout(completionPauseTimerRef.current);
      }
      if (!isFinishingRef.current) {
        cancelAnimation(containerOpacity);
        cancelAnimation(progressValue);
        cancelAnimation(shimmerProgress);
      }
    };
  }, [containerOpacity, progressValue, shimmerProgress]);

  const containerAnimStyle = useAnimatedStyle(() => ({
    opacity: containerOpacity.value,
  }));

  const barFillStyle = useAnimatedStyle(() => ({
    width: `${Math.min(100, Math.max(1, progressValue.value * 100))}%`,
  }));

  const shimmerStyle = useAnimatedStyle(() => {
    const activeFillWidth = Math.max(barHeight, barWidth * progressValue.value);
    const sweepWidth = Math.max(24, barWidth * 0.14);
    return {
      transform: [
        {
          translateX: -sweepWidth + shimmerProgress.value * (activeFillWidth + sweepWidth * 2),
        },
      ],
    };
  });

  const tipGlowWidth = Math.max(14, barHeight * 1.45);
  const shimmerSweepWidth = Math.max(24, barWidth * 0.14);

  return (
    <Animated.View style={[styles.screen, containerAnimStyle]}>
      {/* Dark navy gradient fills any extra space above/below or beside contained artwork */}
      <LinearGradient
        colors={['#00031b', '#00011a', '#000019']}
        locations={[0, 0.5, 1]}
        style={StyleSheet.absoluteFill}
      />

      {/* Contained Artwork Frame (941 x 1672 aspect preserved) */}
      <View
        style={[
          styles.artworkFrame,
          {
            left: imgLeft,
            top: imgTop,
            width: imgWidth,
            height: imgHeight,
          },
        ]}
      >
        <Image
          fadeDuration={0}
          resizeMode="contain"
          source={SPLASH_CLEAN_ARTWORK}
          style={styles.artworkImage}
          onError={triggerEntrance}
          onLoad={triggerEntrance}
        />

        {/* Animated Progress Bar: left 19.3%, top 76%, width 61%, height 2.3% */}
        <View
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 1, max: 100, now: displayPercent }}
          style={[
            styles.barTrackOuter,
            {
              left: barLeft,
              top: barTop,
              width: barWidth,
              height: barHeight,
              borderRadius: barRadius,
              borderWidth: barBorderWidth,
            },
          ]}
        >
          <View style={[styles.barClip, { borderRadius: barRadius }]}>
            <Animated.View style={[styles.barFill, { borderRadius: barRadius }, barFillStyle]}>
              <View style={[styles.gradientCanvas, { width: barWidth }]}>
                <LinearGradient
                  colors={['#2563EB', '#6366F1', '#A855F7', '#E879F9', '#F472B6']}
                  end={{ x: 1, y: 0.5 }}
                  locations={[0, 0.28, 0.56, 0.82, 1]}
                  start={{ x: 0, y: 0.5 }}
                  style={StyleSheet.absoluteFill}
                />
              </View>

              {/* Soft shimmer sweep across filled track */}
              <Animated.View style={[styles.shimmerContainer, shimmerStyle]}>
                <LinearGradient
                  colors={['transparent', 'rgba(255, 255, 255, 0.35)', 'transparent']}
                  end={{ x: 1, y: 0 }}
                  start={{ x: 0, y: 0 }}
                  style={{
                    width: shimmerSweepWidth,
                    height: '100%',
                    transform: [{ skewX: '-22deg' }],
                  }}
                />
              </Animated.View>

              {/* Glowing white tip at the leading edge of the fill */}
              <LinearGradient
                colors={['rgba(255, 255, 255, 0)', 'rgba(255, 230, 255, 0.85)', '#FFFFFF']}
                end={{ x: 1, y: 0.5 }}
                locations={[0, 0.58, 1]}
                start={{ x: 0, y: 0.5 }}
                style={[styles.leadingWhiteTip, { width: tipGlowWidth, borderRadius: barRadius }]}
              />
            </Animated.View>
          </View>
        </View>

        {/* Synced Percentage Readout at ~80% of displayed image height */}
        <View pointerEvents="none" style={[styles.loadingLabelRow, { top: labelTop }]}>
          <Text style={[styles.loadingLabel, { fontSize: labelFontSize }]}>
            Loading... {displayPercent}%
          </Text>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: '#00031b',
  },
  artworkFrame: {
    position: 'absolute',
  },
  artworkImage: {
    width: '100%',
    height: '100%',
  },
  barTrackOuter: {
    position: 'absolute',
    backgroundColor: '#0A0620',
    borderColor: 'rgba(216, 180, 254, 0.78)',
    shadowColor: '#A855F7',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.75,
    shadowRadius: 8,
    elevation: 6,
  },
  barClip: {
    flex: 1,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    overflow: 'hidden',
  },
  gradientCanvas: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
  },
  shimmerContainer: {
    position: 'absolute',
    top: 0,
    bottom: 0,
  },
  leadingWhiteTip: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: 0,
  },
  loadingLabelRow: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingLabel: {
    color: '#FFFFFF',
    fontWeight: '600',
    letterSpacing: 0.35,
    fontVariant: ['tabular-nums'],
    textShadowColor: 'rgba(192, 132, 252, 0.5)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 8,
  },
});
