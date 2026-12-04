import React, { useEffect, useRef } from 'react';
import { View, Text, Modal, Pressable, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, {
  Path,
  Rect,
  Circle,
  Polygon,
  Ellipse,
  Line,
  Defs,
  RadialGradient,
  LinearGradient as SvgLinearGradient,
  Stop,
} from 'react-native-svg';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { useTheme } from '@theme';

export interface MissionCompletionModalProps {
  visible: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function MissionCompletionModal({
  visible,
  onConfirm,
  onCancel,
}: MissionCompletionModalProps) {
  const { isLight } = useTheme();
  const isConfirmingRef = useRef(false);

  useEffect(() => {
    if (visible) {
      isConfirmingRef.current = false;
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
  }, [visible]);

  const handleConfirm = () => {
    if (isConfirmingRef.current) return;
    isConfirmingRef.current = true;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    onConfirm();
  };

  const handleCancel = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onCancel();
  };

  return (
    <Modal
      statusBarTranslucent
      transparent
      animationType="fade"
      visible={visible}
      onRequestClose={handleCancel}
    >
      <View style={styles.overlay}>
        {/* Modal Card */}
        <View
          style={[
            styles.card,
            isLight && {
              backgroundColor: '#FFFFFF',
              borderColor: '#E2E6EF',
              shadowColor: 'rgba(0,0,0,0.08)',
            },
          ]}
        >
          {/* Top-Right Close Button */}
          <Pressable
            accessibilityLabel="Close confirmation modal"
            accessibilityRole="button"
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={[
              styles.closeButton,
              isLight && { backgroundColor: '#F1F5F9', borderColor: '#E2E6EF' },
            ]}
            onPress={handleCancel}
          >
            <Ionicons color={isLight ? '#536174' : '#9CA3AF'} name="close" size={16} />
          </Pressable>

          {/* Glowing Checkmark & Celebration Artwork */}
          <View style={styles.artworkContainer}>
            <Svg height={130} viewBox="0 0 200 130" width={200}>
              <Defs>
                {/* Horizontal Floor Glow */}
                <RadialGradient cx="50%" cy="50%" id="floorGlow" r="50%">
                  <Stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.45" />
                  <Stop offset="100%" stopColor="#8B5CF6" stopOpacity="0" />
                </RadialGradient>

                {/* Badge Center Glow Halo */}
                <RadialGradient cx="50%" cy="50%" id="purpleHalo" r="50%">
                  <Stop offset="0%" stopColor="#A855F7" stopOpacity="0.5" />
                  <Stop offset="55%" stopColor="#7C3AED" stopOpacity="0.22" />
                  <Stop offset="100%" stopColor="#7C3AED" stopOpacity="0" />
                </RadialGradient>

                {/* Neon Ring Gradient */}
                <SvgLinearGradient id="neonRingGrad" x1="0%" x2="100%" y1="0%" y2="100%">
                  <Stop offset="0%" stopColor="#E879F9" />
                  <Stop offset="50%" stopColor="#A855F7" />
                  <Stop offset="100%" stopColor="#6366F1" />
                </SvgLinearGradient>
              </Defs>

              {/* Floor Pedestal Glow & Ring */}
              <Ellipse
                cx="100"
                cy="100"
                fill="url(#floorGlow)"
                rx="70"
                ry="12"
                stroke="rgba(168, 85, 247, 0.35)"
                strokeWidth="1"
              />
              <Line
                stroke="rgba(192, 132, 252, 0.35)"
                strokeWidth="1"
                x1="50"
                x2="150"
                y1="100"
                y2="100"
              />

              {/* Diffuse Purple Radial Halo */}
              <Circle cx="100" cy="58" fill="url(#purpleHalo)" r="52" />

              {/* Ray burst lines */}
              <Line
                stroke="rgba(192, 132, 252, 0.45)"
                strokeLinecap="round"
                strokeWidth="1.5"
                x1="100"
                x2="100"
                y1="18"
                y2="10"
              />
              <Line
                stroke="rgba(192, 132, 252, 0.35)"
                strokeLinecap="round"
                strokeWidth="1.5"
                x1="66"
                x2="58"
                y1="32"
                y2="24"
              />
              <Line
                stroke="rgba(192, 132, 252, 0.35)"
                strokeLinecap="round"
                strokeWidth="1.5"
                x1="134"
                x2="142"
                y1="32"
                y2="24"
              />

              {/* Floating Confetti Shards */}
              {/* Top-left magenta */}
              <Rect
                fill="#E879F9"
                height="7"
                rx="2"
                transform="translate(56, 32) rotate(-35)"
                width="13"
                x="-6.5"
                y="-3.5"
              />
              {/* Top-right gold */}
              <Rect
                fill="#FDE047"
                height="7"
                rx="2"
                transform="translate(144, 34) rotate(28)"
                width="13"
                x="-6.5"
                y="-3.5"
              />
              {/* Bottom-left warm amber */}
              <Rect
                fill="#F59E0B"
                height="7"
                rx="2"
                transform="translate(50, 78) rotate(35)"
                width="14"
                x="-7"
                y="-3.5"
              />
              {/* Bottom-right violet */}
              <Rect
                fill="#A855F7"
                height="7"
                rx="2"
                transform="translate(152, 76) rotate(-40)"
                width="14"
                x="-7"
                y="-3.5"
              />

              {/* Sparkle Stars & Dots */}
              <Polygon
                fill="#FFFFFF"
                opacity="0.9"
                points="72,16 73.5,20 77.5,21.5 73.5,23 72,27 70.5,23 66.5,21.5 70.5,20"
              />
              <Circle cx="138" cy="18" fill="#DDD6FE" opacity="0.85" r="2" />
              <Circle cx="148" cy="62" fill="#FFFFFF" opacity="0.75" r="1.8" />
              <Circle cx="44" cy="58" fill="#E879F9" opacity="0.8" r="1.8" />
              <Circle cx="130" cy="94" fill="#FDE047" opacity="0.9" r="1.6" />

              {/* Outer Glow Halo Ring */}
              <Circle
                cx="100"
                cy="58"
                fill="none"
                r="41"
                stroke="rgba(168, 85, 247, 0.28)"
                strokeWidth="1.5"
              />

              {/* Main Circular Badge */}
              <Circle
                cx="100"
                cy="58"
                fill="#160C2C"
                r="36"
                stroke="url(#neonRingGrad)"
                strokeWidth="3.5"
              />

              {/* Checkmark Symbol inside Badge */}
              <Path
                d="M 88 58 L 97 67 L 114 47"
                fill="none"
                stroke="#FFFFFF"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="4.5"
              />
            </Svg>
          </View>

          {/* Title Row: "Complete Mission?" */}
          <View style={styles.titleRow}>
            <Text
              maxFontSizeMultiplier={1.2}
              style={[styles.titleMission, isLight && { color: '#172033' }]}
            >
              Complete{' '}
            </Text>
            <Text
              maxFontSizeMultiplier={1.2}
              style={[
                styles.titleCompleted,
                isLight && { color: '#7138D4', textShadowColor: 'transparent' },
              ]}
            >
              Mission?
            </Text>
          </View>

          {/* Subtitle */}
          <Text
            maxFontSizeMultiplier={1.2}
            style={[styles.subtitle, isLight && { color: '#536174' }]}
          >
            Are you sure you’ve completed this mission?
          </Text>

          {/* Motivational Progress Card */}
          <View
            accessibilityLabel="Motivational reminder: You can fool the world, but your progress never lies. Confirm this only if you’ve genuinely completed the mission."
            accessibilityRole="text"
            accessible={true}
            style={[
              styles.motivationalCard,
              isLight && { backgroundColor: '#F6F7FB', borderColor: '#E2E6EF' },
            ]}
          >
            {/* Left Squircle Icon */}
            <View
              style={[
                styles.trendIconContainer,
                isLight && { backgroundColor: '#EDE9FE', borderColor: '#DDD6FE' },
              ]}
            >
              <Ionicons color="#D76BF9" name="shield-checkmark-outline" size={26} />
            </View>

            {/* Motivational Text */}
            <View style={styles.motivationalTextContainer}>
              <Text
                maxFontSizeMultiplier={1.2}
                style={[styles.quoteText, isLight && { color: '#172033' }]}
              >
                You can fool the world,
              </Text>
              <Text
                maxFontSizeMultiplier={1.2}
                style={[styles.quoteText, isLight && { color: '#172033' }]}
              >
                but your progress never lies.
              </Text>
              <Text
                maxFontSizeMultiplier={1.2}
                style={[styles.quoteSubtext, isLight && { color: '#536174' }]}
              >
                Confirm this only if you’ve genuinely completed the mission.
              </Text>
            </View>
          </View>

          {/* Bottom Action Buttons */}
          <View style={styles.buttonRow}>
            {/* Cancel Button */}
            <Pressable
              accessibilityLabel="Cancel"
              accessibilityRole="button"
              style={[
                styles.cancelButton,
                isLight && { backgroundColor: '#F1F5F9', borderColor: '#E2E6EF' },
              ]}
              onPress={handleCancel}
            >
              <Text
                maxFontSizeMultiplier={1.2}
                style={[styles.cancelButtonText, isLight && { color: '#536174' }]}
              >
                Cancel
              </Text>
            </Pressable>

            {/* Confirm Button */}
            <Pressable
              accessibilityLabel="Confirm"
              accessibilityRole="button"
              style={styles.confirmButtonWrapper}
              onPress={handleConfirm}
            >
              <LinearGradient
                colors={['#6366F1', '#8B5CF6', '#D946EF']}
                end={{ x: 1, y: 0.5 }}
                start={{ x: 0, y: 0.5 }}
                style={styles.confirmGradient}
              >
                <View style={styles.confirmContent}>
                  <Text maxFontSizeMultiplier={1.2} style={styles.confirmButtonText}>
                    Confirm
                  </Text>
                  <Text maxFontSizeMultiplier={1.2} style={styles.confirmArrowText}>
                    →
                  </Text>
                </View>
              </LinearGradient>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.78)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  card: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#0F0C20',
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: 'rgba(139, 92, 246, 0.65)',
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 22,
    alignItems: 'center',
    // Neon purple outer glow
    shadowColor: '#8B5CF6',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.65,
    shadowRadius: 24,
    elevation: 12,
  },
  closeButton: {
    position: 'absolute',
    top: 14,
    right: 14,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  artworkContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  titleMission: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  titleCompleted: {
    color: '#C084FC',
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: 0.3,
    textShadowColor: 'rgba(192, 132, 252, 0.75)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 10,
  },
  subtitle: {
    color: '#9CA3AF',
    fontSize: 13.5,
    fontWeight: '400',
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 18,
  },
  motivationalCard: {
    width: '100%',
    backgroundColor: 'rgba(22, 18, 46, 0.85)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.22)',
    paddingVertical: 14,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },
  trendIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#20163B',
    borderWidth: 1,
    borderColor: 'rgba(192, 132, 252, 0.25)',
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
    marginTop: 0,
  },
  motivationalTextContainer: {
    flex: 1,
    marginLeft: 14,
  },
  quoteText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
  quoteSubtext: {
    color: '#71717A',
    fontSize: 11.5,
    marginTop: 4,
    lineHeight: 16,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 20,
    width: '100%',
  },
  cancelButton: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancelButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
  },
  confirmButtonWrapper: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    overflow: 'hidden',
    shadowColor: '#A855F7',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.55,
    shadowRadius: 10,
    elevation: 6,
  },
  confirmGradient: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  confirmContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  confirmArrowText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    marginLeft: 6,
  },
});
