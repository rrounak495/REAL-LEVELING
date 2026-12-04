import React from 'react';
import { StyleSheet, View, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import Svg, {
  Defs,
  LinearGradient,
  RadialGradient,
  Stop,
  Path,
  G,
  Circle,
  Rect,
  Ellipse,
} from 'react-native-svg';
import { fontFamily, useTheme } from '@/theme';

export function InventoryHeroBanner() {
  const { t } = useTranslation();
  const { isLight } = useTheme();

  return (
    <View
      style={[
        styles.cardContainer,
        isLight && {
          backgroundColor: '#FFFFFF',
          borderColor: '#E2E6EF',
          shadowColor: 'rgba(0,0,0,0.06)',
        },
      ]}
    >
      {/* Left text column */}
      <View style={styles.leftColumn}>
        <Text style={[styles.brandTag, isLight && { color: '#7138D4' }]}>
          {t('inventorySection.heroTag', 'LEVEL UP. GET')}
        </Text>

        <Text style={[styles.heading, isLight && { color: '#172033' }]}>
          {t('inventorySection.heroTitle1', 'Mystery')}
          {'\n'}
          {t('inventorySection.heroTitle2', 'Gifts')}
          {'\n'}
          <Text style={[styles.highlightText, isLight && { color: '#7138D4' }]}>
            {t('inventorySection.heroTitleHighlight1', 'Await')}
            {'\n'}
            {t('inventorySection.heroTitleHighlight2', 'You!')}
          </Text>
        </Text>

        <Text style={[styles.subtitle, isLight && { color: '#536174' }]}>
          {t(
            'inventorySection.heroSubtitle',
            'Complete ranks, unlock\nexclusive items and\nmake your fitness\njourney more exciting.',
          )}
        </Text>
      </View>

      {/* Right Graphic: 3D Mystery Gift Box + Energy Ring + Slogan */}
      <View style={styles.rightGraphicContainer}>
        <Svg fill="none" height={120} viewBox="0 0 140 120" width={140}>
          <Defs>
            {/* Radial Purple Glow */}
            <RadialGradient cx="50%" cy="55%" id="giftGlow" r="50%">
              <Stop offset="0%" stopColor="#A855F7" stopOpacity="0.5" />
              <Stop offset="60%" stopColor="#7C3AED" stopOpacity="0.2" />
              <Stop offset="100%" stopColor="#3B0764" stopOpacity="0" />
            </RadialGradient>

            {/* Box Body Front Gradient */}
            <LinearGradient id="boxFrontGrad" x1="0%" x2="0%" y1="0%" y2="100%">
              <Stop offset="0%" stopColor="#581C87" stopOpacity="1" />
              <Stop offset="100%" stopColor="#2E1065" stopOpacity="1" />
            </LinearGradient>

            {/* Box Body Side Gradient */}
            <LinearGradient id="boxSideGrad" x1="0%" x2="100%" y1="0%" y2="0%">
              <Stop offset="0%" stopColor="#6B21A8" stopOpacity="1" />
              <Stop offset="100%" stopColor="#3B0764" stopOpacity="1" />
            </LinearGradient>

            {/* Box Lid Gradient */}
            <LinearGradient id="lidGrad" x1="0%" x2="100%" y1="0%" y2="100%">
              <Stop offset="0%" stopColor="#9333EA" stopOpacity="1" />
              <Stop offset="50%" stopColor="#7C3AED" stopOpacity="1" />
              <Stop offset="100%" stopColor="#4C1D95" stopOpacity="1" />
            </LinearGradient>

            {/* Ribbon Gradient */}
            <LinearGradient id="ribbonGrad" x1="0%" x2="100%" y1="0%" y2="100%">
              <Stop offset="0%" stopColor="#FAF5FF" stopOpacity="1" />
              <Stop offset="40%" stopColor="#E9D5FF" stopOpacity="1" />
              <Stop offset="80%" stopColor="#C084FC" stopOpacity="1" />
              <Stop offset="100%" stopColor="#9333EA" stopOpacity="1" />
            </LinearGradient>

            {/* Energy Ring Gradient */}
            <LinearGradient id="ringGrad" x1="0%" x2="100%" y1="0%" y2="0%">
              <Stop offset="0%" stopColor="#C084FC" stopOpacity="0.2" />
              <Stop offset="50%" stopColor="#E9D5FF" stopOpacity="0.9" />
              <Stop offset="100%" stopColor="#C084FC" stopOpacity="0.2" />
            </LinearGradient>

            {/* Sparkle Star Gradient */}
            <LinearGradient id="starGrad" x1="0%" x2="100%" y1="0%" y2="100%">
              <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
              <Stop offset="60%" stopColor="#E9D5FF" stopOpacity="0.9" />
              <Stop offset="100%" stopColor="#C084FC" stopOpacity="0.6" />
            </LinearGradient>
          </Defs>

          {/* Background Ambient Glow */}
          <Circle cx="68" cy="62" fill="url(#giftGlow)" r="50" />

          {/* Floating Elliptical Energy Ring (behind box) */}
          <Ellipse
            cx="68"
            cy="70"
            fill="none"
            opacity={0.8}
            rx="52"
            ry="18"
            stroke="url(#ringGrad)"
            strokeWidth="1.6"
            transform="rotate(-8 68 70)"
          />

          {/* 3D Isometric Gift Box */}
          <G transform="translate(38, 30)">
            {/* Box Front Face */}
            <Rect
              fill="url(#boxFrontGrad)"
              height="38"
              rx="4"
              stroke="#A855F7"
              strokeWidth="0.8"
              width="48"
              x="6"
              y="28"
            />

            {/* Box Lid */}
            <Rect
              fill="url(#lidGrad)"
              height="12"
              rx="3"
              stroke="#D8B4FE"
              strokeWidth="1"
              width="56"
              x="2"
              y="20"
            />

            {/* Vertical Ribbon */}
            <Rect fill="url(#ribbonGrad)" height="46" width="8" x="26" y="20" />

            {/* Horizontal Ribbon on Lid */}
            <Rect fill="url(#ribbonGrad)" height="4" opacity={0.9} width="56" x="2" y="24" />

            {/* Ribbon Bow on Top */}
            {/* Left Bow Loop */}
            <Path d="M30,20 C24,12 18,14 24,19 C27,21 30,20 30,20 Z" fill="url(#ribbonGrad)" />
            {/* Right Bow Loop */}
            <Path d="M30,20 C36,12 42,14 36,19 C33,21 30,20 30,20 Z" fill="url(#ribbonGrad)" />
            {/* Bow Knot */}
            <Circle cx="30" cy="20" fill="#FAF5FF" r="3" />

            {/* Embossed Glowing Question Mark ? */}
            <Path
              d="M26,38 C26,35 28,33 31,33 C34,33 36,35 36,37.5 C36,39.5 34.5,41 33,42.5 C31.5,44 31.5,46 31.5,47"
              fill="none"
              stroke="#FAF5FF"
              strokeLinecap="round"
              strokeWidth="2.4"
            />
            <Circle cx="31.5" cy="52" fill="#FAF5FF" r="1.6" />
          </G>

          {/* Floating Sparkles */}
          {/* Top-Right Big Sparkle */}
          <G transform="translate(112, 18)">
            <Path
              d="M0,-7 Q0.8,-0.8 7,0 Q0.8,0.8 0,7 Q-0.8,0.8 -7,0 Q-0.8,-0.8 0,-7 Z"
              fill="url(#starGrad)"
            />
            <Circle cx="0" cy="0" fill="#FFFFFF" r="1.3" />
          </G>

          {/* Lower Left Sparkle */}
          <G transform="translate(20, 78)">
            <Path
              d="M0,-5 Q0.6,-0.6 5,0 Q0.6,0.6 0,5 Q-0.6,0.6 -5,0 Q-0.6,-0.6 0,-5 Z"
              fill="url(#starGrad)"
              opacity={0.85}
            />
          </G>

          {/* Tiny Sparkle Upper Left */}
          <G transform="translate(28, 22)">
            <Path
              d="M0,-3.5 Q0.5,-0.5 3.5,0 Q0.5,0.5 0,3.5 Q-0.5,0.5 -3.5,0 Q-0.5,-0.5 0,-3.5 Z"
              fill="url(#starGrad)"
              opacity={0.7}
            />
          </G>
        </Svg>

        {/* Far Right Slogan */}
        <View style={styles.sloganContainer}>
          <Text style={[styles.sloganText, isLight && { color: '#172033' }]}>Same</Text>
          <Text style={[styles.sloganText, isLight && { color: '#172033' }]}>Effort</Text>
          <Text
            style={[styles.sloganText, styles.sloganHighlight, isLight && { color: '#7138D4' }]}
          >
            Bigger
          </Text>
          <Text
            style={[styles.sloganText, styles.sloganHighlight, isLight && { color: '#7138D4' }]}
          >
            Rewards!
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cardContainer: {
    backgroundColor: '#0D0C1E',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(168, 85, 247, 0.22)',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    overflow: 'hidden',
    position: 'relative',
    marginBottom: 14,
  },
  leftColumn: {
    flex: 1,
    paddingRight: 8,
    justifyContent: 'center',
  },
  brandTag: {
    color: '#A855F7',
    fontSize: 10,
    fontFamily: fontFamily.inter.bold,
    letterSpacing: 1.5,
    marginBottom: 4,
    textTransform: 'uppercase',
  },
  heading: {
    color: '#FFFFFF',
    fontSize: 20,
    fontFamily: fontFamily.inter.bold,
    lineHeight: 25,
    marginBottom: 6,
  },
  highlightText: {
    color: '#E879F9',
  },
  subtitle: {
    color: '#94A3B8',
    fontSize: 11,
    fontFamily: fontFamily.inter.regular,
    lineHeight: 15,
  },
  rightGraphicContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    position: 'relative',
  },
  sloganContainer: {
    justifyContent: 'center',
    marginLeft: 2,
    opacity: 0.9,
  },
  sloganText: {
    color: '#E2E8F0',
    fontSize: 9.5,
    fontFamily: fontFamily.inter.bold,
    fontStyle: 'italic',
    lineHeight: 13,
    textAlign: 'left',
  },
  sloganHighlight: {
    color: '#E879F9',
  },
});
