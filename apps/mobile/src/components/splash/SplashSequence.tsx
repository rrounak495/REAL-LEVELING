import React, { useState, useCallback, useEffect } from 'react';
import { StyleSheet, View, StatusBar, BackHandler, Platform } from 'react-native';
import { AnimatedSplash } from './AnimatedSplash';

export interface SplashSequenceProps {
  fontsReady: boolean;
  isInitialized: boolean;
  onFinish: () => void;
}

export type SplashStage = 'animated' | 'done';

// Module-level cold-start guard ensures splash runs only once per process launch.
let hasCompletedColdStartSplash = false;

/**
 * 2-Stage Launch Splash Orchestration:
 * 1. Native Splash (Android Window, hidden once clean artwork has loaded)
 * 2. AnimatedSplash (941x1672 artwork + synced neon progress bar & % counter)
 * 3. Handoff to Login or Main Tabs
 */
export function SplashSequence({ fontsReady, isInitialized, onFinish }: SplashSequenceProps) {
  const [stage, setStage] = useState<SplashStage>(() =>
    hasCompletedColdStartSplash ? 'done' : 'animated',
  );
  const didNotifyRef = React.useRef(false);

  const notifyFinishOnce = useCallback(() => {
    if (didNotifyRef.current) return;
    didNotifyRef.current = true;
    onFinish();
  }, [onFinish]);

  const handleAnimatedFinish = useCallback(() => {
    hasCompletedColdStartSplash = true;
    setStage('done');
    notifyFinishOnce();
  }, [notifyFinishOnce]);

  // If cold-start splash already completed in this session, notify parent cleanly once
  useEffect(() => {
    if (stage === 'done') {
      notifyFinishOnce();
    }
  }, [stage, notifyFinishOnce]);

  // Consume Android hardware back button while splash is active so it cannot break launch flow
  useEffect(() => {
    if (Platform.OS !== 'android' || stage !== 'animated') return undefined;

    const subscription = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => {
      subscription.remove();
    };
  }, [stage]);

  if (stage === 'done') {
    return null;
  }

  return (
    <View style={styles.container}>
      <StatusBar translucent backgroundColor="transparent" barStyle="light-content" />
      <AnimatedSplash
        fontsReady={fontsReady}
        isInitialized={isInitialized}
        onFinish={handleAnimatedFinish}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: '#00031b',
    zIndex: 9999,
  },
});
