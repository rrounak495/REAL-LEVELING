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
} from 'react-native-svg';
import { fontFamily, useTheme } from '@/theme';

export function AchievementsHeroCard() {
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
          {t('achievementsSection.brandTag', 'REAL LEVELING')}
        </Text>

        <Text style={[styles.heading, isLight && { color: '#172033' }]}>
          {t('achievementsSection.unlockYour', 'Unlock Your')}{' '}
          <Text style={[styles.highlightText, isLight && { color: '#7138D4' }]}>
            {t('achievementsSection.potential', 'Potential')}
          </Text>
        </Text>

        <Text style={[styles.subtitle, isLight && { color: '#536174' }]}>
          {t(
            'achievementsSection.heroSubtitle',
            'Complete achievements, earn rewards and build a better you.',
          )}
        </Text>
      </View>

      {/* Right Graphic: 3D Trophy + Lock Badge + Motto */}
      <View style={styles.rightGraphicContainer}>
        {/* SVG Illustration */}
        <Svg fill="none" height={120} viewBox="0 0 135 120" width={135}>
          <Defs>
            {/* Ambient Purple Radial Glow */}
            <RadialGradient cx="50%" cy="50%" id="ambientGlow" r="50%">
              <Stop offset="0%" stopColor="#A855F7" stopOpacity="0.45" />
              <Stop offset="65%" stopColor="#7C3AED" stopOpacity="0.15" />
              <Stop offset="100%" stopColor="#4C1D95" stopOpacity="0" />
            </RadialGradient>

            {/* Cup Body Gradient */}
            <RadialGradient cx="45%" cy="35%" id="cupGrad" r="60%">
              <Stop offset="0%" stopColor="#F5E8FF" stopOpacity="1" />
              <Stop offset="25%" stopColor="#D8B4FE" stopOpacity="1" />
              <Stop offset="60%" stopColor="#A855F7" stopOpacity="1" />
              <Stop offset="90%" stopColor="#6B21A8" stopOpacity="1" />
              <Stop offset="100%" stopColor="#3B0764" stopOpacity="1" />
            </RadialGradient>

            {/* Cup Rim Gradient */}
            <LinearGradient id="rimGrad" x1="0%" x2="100%" y1="0%" y2="0%">
              <Stop offset="0%" stopColor="#C084FC" stopOpacity="0.9" />
              <Stop offset="40%" stopColor="#FAF5FF" stopOpacity="1" />
              <Stop offset="80%" stopColor="#C084FC" stopOpacity="0.9" />
              <Stop offset="100%" stopColor="#7E22CE" stopOpacity="0.9" />
            </LinearGradient>

            {/* Handle Gradient */}
            <LinearGradient id="handleGrad" x1="0%" x2="100%" y1="0%" y2="100%">
              <Stop offset="0%" stopColor="#E9D5FF" stopOpacity="1" />
              <Stop offset="50%" stopColor="#A855F7" stopOpacity="1" />
              <Stop offset="100%" stopColor="#4C1D95" stopOpacity="1" />
            </LinearGradient>

            {/* Stem Gradient */}
            <LinearGradient id="stemGrad" x1="0%" x2="100%" y1="0%" y2="0%">
              <Stop offset="0%" stopColor="#6B21A8" stopOpacity="1" />
              <Stop offset="50%" stopColor="#C084FC" stopOpacity="1" />
              <Stop offset="100%" stopColor="#4C1D95" stopOpacity="1" />
            </LinearGradient>

            {/* Rock Facets */}
            <LinearGradient id="rock1" x1="0%" x2="100%" y1="0%" y2="100%">
              <Stop offset="0%" stopColor="#581C87" stopOpacity="0.9" />
              <Stop offset="100%" stopColor="#1E1035" stopOpacity="0.95" />
            </LinearGradient>
            <LinearGradient id="rock2" x1="0%" x2="0%" y1="0%" y2="100%">
              <Stop offset="0%" stopColor="#7C3AED" stopOpacity="0.9" />
              <Stop offset="100%" stopColor="#2E1065" stopOpacity="1" />
            </LinearGradient>

            {/* Lock Badge Background */}
            <LinearGradient id="lockBadgeGrad" x1="0%" x2="0%" y1="0%" y2="100%">
              <Stop offset="0%" stopColor="#A855F7" stopOpacity="0.95" />
              <Stop offset="100%" stopColor="#6B21A8" stopOpacity="0.95" />
            </LinearGradient>

            {/* Sparkle Star Gradient */}
            <LinearGradient id="sparkleGrad" x1="0%" x2="100%" y1="0%" y2="100%">
              <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
              <Stop offset="50%" stopColor="#E9D5FF" stopOpacity="0.9" />
              <Stop offset="100%" stopColor="#C084FC" stopOpacity="0.6" />
            </LinearGradient>
          </Defs>

          {/* Ambient Glow */}
          <Circle cx="65" cy="52" fill="url(#ambientGlow)" r="50" />

          {/* Rocky Pedestal */}
          <G opacity={0.95}>
            <Path d="M18 112 L45 86 L78 89 L110 112 Z" fill="url(#rock1)" />
            <Path d="M30 118 L55 84 L72 85 L60 118 Z" fill="url(#rock2)" />
            <Path d="M60 118 L72 85 L92 90 L105 118 Z" fill="url(#rock1)" />
            <Path
              d="M45,86 L55,84 L72,85 L92,90"
              stroke="#C084FC"
              strokeOpacity={0.6}
              strokeWidth={1.2}
            />
          </G>

          {/* Pedestal Top Slab */}
          <Path
            d="M48 83 L78 83 L84 89 L44 89 Z"
            fill="#4C1D95"
            stroke="#A855F7"
            strokeOpacity={0.7}
            strokeWidth={0.8}
          />

          {/* Trophy Base */}
          <Path
            d="M47,81 C47,79 53,77 63,77 C73,77 79,79 79,81 L77,84 L49,84 Z"
            fill="url(#stemGrad)"
          />

          {/* Trophy Stem */}
          <Path d="M59,64 L67,64 L66,78 L60,78 Z" fill="url(#stemGrad)" />
          <Circle cx="63" cy="64" fill="#E9D5FF" opacity={0.9} r={3.5} />
          <Circle cx="63" cy="64" fill="#9333EA" r="2.5" />

          {/* Left Handle */}
          <Path
            d="M46,34 C36,34 30,42 30,50 C30,58 37,64 46,62 L47,58 C40,59 34,55 34,50 C34,44 38,38 46,38 Z"
            fill="url(#handleGrad)"
          />

          {/* Right Handle */}
          <Path
            d="M80,34 C90,34 96,42 96,50 C96,58 89,64 80,62 L79,58 C86,59 92,55 92,50 C92,44 88,38 80,38 Z"
            fill="url(#handleGrad)"
          />

          {/* Trophy Cup Body */}
          <Path d="M43,28 C43,51 50,65 63,65 C76,65 83,51 83,28 Z" fill="url(#cupGrad)" />

          {/* Cup Rim Highlight */}
          <Path
            d="M42,28 C42,25 51,23 63,23 C75,23 84,25 84,28 C84,31 75,33 63,33 C51,33 42,31 42,28 Z"
            fill="url(#rimGrad)"
            stroke="#FAF5FF"
            strokeWidth="0.8"
          />

          {/* Star on Cup */}
          <Path
            d="M63,37 L64.8,42.2 L70,42.5 L66,46 L67.3,51 L63,48.5 L58.7,51 L60,46 L56,42.5 L61.2,42.2 Z"
            fill="#FAF5FF"
            opacity={0.85}
          />

          {/* Floating Sparkles */}
          {/* Top-Right Big Sparkle */}
          <G transform="translate(102, 16)">
            <Path
              d="M0,-7 Q0.8,-0.8 7,0 Q0.8,0.8 0,7 Q-0.8,0.8 -7,0 Q-0.8,-0.8 0,-7 Z"
              fill="url(#sparkleGrad)"
            />
            <Circle cx="0" cy="0" fill="#FFFFFF" r="1.3" />
          </G>

          {/* Upper Left Sparkle */}
          <G transform="translate(22, 28)">
            <Path
              d="M0,-5 Q0.6,-0.6 5,0 Q0.6,0.6 0,5 Q-0.6,0.6 -5,0 Q-0.6,-0.6 0,-5 Z"
              fill="url(#sparkleGrad)"
              opacity={0.85}
            />
          </G>

          {/* Tiny Sparkle Bottom Right */}
          <G transform="translate(108, 55)">
            <Path
              d="M0,-4 Q0.5,-0.5 4,0 Q0.5,0.5 0,4 Q-0.5,0.5 -4,0 Q-0.5,-0.5 0,-4 Z"
              fill="url(#sparkleGrad)"
              opacity={0.7}
            />
          </G>

          {/* Glowing Purple Padlock Badge in front of the trophy */}
          <G transform="translate(73, 58)">
            {/* Soft Padlock Glow */}
            <Rect fill="#A855F7" height="26" opacity={0.35} rx="7" width="24" x="-2" y="-2" />
            {/* Padlock Body Container */}
            <Rect
              fill="url(#lockBadgeGrad)"
              height="22"
              rx="6"
              stroke="#E9D5FF"
              strokeWidth="1"
              width="20"
              x="0"
              y="0"
            />
            {/* Padlock Shackle */}
            <Path
              d="M6,6 L6,4.5 C6,2.5 7.8,1 10,1 C12.2,1 14,2.5 14,4.5 L14,6"
              fill="none"
              stroke="#FAF5FF"
              strokeLinecap="round"
              strokeWidth="1.8"
            />
            {/* Keyhole */}
            <Circle cx="10" cy="11.5" fill="#FAF5FF" r="1.8" />
            <Path d="M9.2,12 L10.8,12 L10.5,15.5 L9.5,15.5 Z" fill="#FAF5FF" />
          </G>
        </Svg>

        {/* Far Right Stacked Motto */}
        <View style={styles.mottoContainer}>
          <Text style={[styles.mottoText, isLight && { color: '#7138D4' }]}>DISCIPLINE</Text>
          <Text style={styles.mottoText}>BUILDS</Text>
          <Text style={styles.mottoText}>A BRIGHTER</Text>
          <Text style={styles.mottoText}>TOMORROW</Text>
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
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    overflow: 'hidden',
    position: 'relative',
  },
  leftColumn: {
    flex: 1,
    paddingRight: 10,
    justifyContent: 'center',
  },
  brandTag: {
    color: '#A855F7',
    fontSize: 10.5,
    fontFamily: fontFamily.inter.bold,
    letterSpacing: 1.5,
    marginBottom: 5,
    textTransform: 'uppercase',
  },
  heading: {
    color: '#FFFFFF',
    fontSize: 20,
    fontFamily: fontFamily.inter.bold,
    lineHeight: 26,
    marginBottom: 6,
  },
  highlightText: {
    color: '#C084FC',
  },
  subtitle: {
    color: '#94A3B8',
    fontSize: 12,
    fontFamily: fontFamily.inter.regular,
    lineHeight: 17,
  },
  rightGraphicContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    position: 'relative',
  },
  mottoContainer: {
    justifyContent: 'center',
    marginLeft: 4,
    opacity: 0.65,
  },
  mottoText: {
    color: '#C084FC',
    fontSize: 7.5,
    fontFamily: fontFamily.inter.bold,
    letterSpacing: 1.1,
    lineHeight: 11,
    textAlign: 'left',
  },
});
