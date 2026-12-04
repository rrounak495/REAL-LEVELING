/* eslint-disable react-hooks/immutability */
/* eslint-disable react-hooks/exhaustive-deps */
import React, { useEffect } from 'react';
import { View, Text, StyleSheet, Modal, Pressable } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSequence,
  withDelay,
  runOnJS,
  FadeOut,
  ZoomIn,
} from 'react-native-reanimated';
import { useRewardStore, type XpRewardEvent, type LevelUpRewardEvent } from '@/store/reward.store';
import { fontFamily } from '@/theme';

/**
 * Global overlay layer to present queued reward events sequentially.
 */
export function RewardOverlay() {
  const { queue, isAnimating, setAnimating, shiftReward } = useRewardStore();
  const currentEvent = queue.length > 0 ? queue[0] : null;

  useEffect(() => {
    if (currentEvent && !isAnimating) {
      setAnimating(true);
    }
  }, [currentEvent, isAnimating, setAnimating]);

  if (!currentEvent || !isAnimating) return null;

  const handleAnimationComplete = () => {
    shiftReward();
  };

  if (currentEvent.type === 'XP') {
    return <XpRewardAnimation event={currentEvent} onComplete={handleAnimationComplete} />;
  }

  if (currentEvent.type === 'LEVEL_UP') {
    return <LevelUpAnimation event={currentEvent} onComplete={handleAnimationComplete} />;
  }

  return null;
}

function XpRewardAnimation({
  event,
  onComplete,
}: {
  event: XpRewardEvent;
  onComplete: () => void;
}) {
  const opacity = useSharedValue(0);
  const translateY = useSharedValue(15);
  const scale = useSharedValue(0.85);

  useEffect(() => {
    // Reset shared values on event change so chained XP animations start cleanly
    opacity.value = 0;
    translateY.value = 15;
    scale.value = 0.85;

    // Total duration: 200ms enter + 550ms hold + 250ms exit = 1000ms (~1.0s)
    opacity.value = withSequence(
      withTiming(1, { duration: 200 }),
      withDelay(
        550,
        withTiming(0, { duration: 250 }, (finished) => {
          if (finished) runOnJS(onComplete)();
        }),
      ),
    );

    translateY.value = withSequence(
      withTiming(0, { duration: 200 }),
      withDelay(550, withTiming(-20, { duration: 250 })),
    );

    scale.value = withSequence(
      withTiming(1, { duration: 200 }),
      withDelay(550, withTiming(0.92, { duration: 250 })),
    );
  }, [event.id, onComplete]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }, { scale: scale.value }],
  }));

  return (
    <View
      accessibilityLabel={`+${event.payload.amount} XP gained`}
      accessibilityLiveRegion="polite"
      pointerEvents="none"
      style={styles.xpContainer}
    >
      <Animated.View style={[styles.xpPill, animatedStyle]}>
        <Text style={styles.xpText}>+{event.payload.amount} XP</Text>
      </Animated.View>
    </View>
  );
}

function LevelUpAnimation({
  event,
  onComplete,
}: {
  event: LevelUpRewardEvent;
  onComplete: () => void;
}) {
  useEffect(() => {
    // Compact duration: ~2.0s or tap to dismiss immediately
    const timer = setTimeout(() => {
      onComplete();
    }, 2200);
    return () => clearTimeout(timer);
  }, [event.id, onComplete]);

  const coinsEarned = Math.max(5, (event.payload.newLevel - event.payload.oldLevel) * 5);

  return (
    <Modal transparent animationType="none" visible={true} onRequestClose={onComplete}>
      <Pressable
        accessibilityHint="Tap to dismiss"
        accessibilityLabel="Level up notification"
        accessibilityRole="button"
        style={styles.levelUpBackdrop}
        onPress={onComplete}
      >
        <Animated.View
          entering={ZoomIn.duration(350).springify()}
          exiting={FadeOut.duration(200)}
          style={styles.levelUpCard}
        >
          <Text style={styles.levelUpTitle}>LEVEL UP</Text>

          <View style={styles.levelUpRow}>
            <Text style={styles.levelOldText}>LVL {event.payload.oldLevel}</Text>
            <Text style={styles.levelArrow}>→</Text>
            <Text style={styles.levelNewText}>LVL {event.payload.newLevel}</Text>
          </View>

          <View style={styles.levelCoinsBadge}>
            <Text style={styles.levelCoinsText}>+{coinsEarned} COINS</Text>
          </View>
        </Animated.View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  xpContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 9999,
  },
  xpPill: {
    backgroundColor: 'rgba(10, 10, 20, 0.92)',
    paddingHorizontal: 28,
    paddingVertical: 12,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: 'rgba(215, 107, 249, 0.6)',
    shadowColor: '#D76BF9',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 16,
    elevation: 10,
  },
  xpText: {
    color: '#D76BF9',
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 26,
    letterSpacing: 2,
    textShadowColor: 'rgba(215, 107, 249, 0.75)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 8,
  },
  levelUpBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(3, 3, 10, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  levelUpCard: {
    width: '84%',
    maxWidth: 320,
    backgroundColor: '#0A0A16',
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: 'rgba(215, 107, 249, 0.5)',
    paddingVertical: 24,
    paddingHorizontal: 20,
    alignItems: 'center',
    shadowColor: '#D76BF9',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 12,
  },
  levelUpTitle: {
    color: '#D76BF9',
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 28,
    letterSpacing: 3,
    marginBottom: 12,
  },
  levelUpRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  levelOldText: {
    color: '#9CA3AF',
    fontFamily: fontFamily.exo2.semiBold,
    fontSize: 18,
    marginRight: 10,
  },
  levelArrow: {
    color: '#D76BF9',
    fontSize: 22,
    fontWeight: 'bold',
  },
  levelNewText: {
    color: '#FFFFFF',
    fontFamily: fontFamily.exo2.bold,
    fontSize: 22,
    marginLeft: 10,
  },
  levelCoinsBadge: {
    backgroundColor: 'rgba(251, 191, 36, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.35)',
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 999,
  },
  levelCoinsText: {
    color: '#FBBF24',
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 16,
    letterSpacing: 1.5,
  },
});
