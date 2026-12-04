import React from 'react';
import { View, StyleSheet, Text } from 'react-native';
import Svg, {
  Defs,
  LinearGradient,
  RadialGradient,
  Stop,
  Circle,
  Ellipse,
  Path,
  G,
  Rect,
} from 'react-native-svg';

interface LanguageGlobeIllustrationProps {
  width?: number;
  height?: number;
}

export function LanguageGlobeIllustration({
  width = 135,
  height = 115,
}: LanguageGlobeIllustrationProps) {
  return (
    <View style={[styles.container, { width, height }]}>
      <Svg fill="none" height={height} viewBox="0 0 135 115" width={width}>
        <Defs>
          {/* Globe Spherical Gradient */}
          <RadialGradient cx="38%" cy="35%" fx="32%" fy="30%" id="globeSphereGrad" r="60%">
            <Stop offset="0%" stopColor="#C4B5FD" stopOpacity="1" />
            <Stop offset="25%" stopColor="#8B5CF6" stopOpacity="1" />
            <Stop offset="65%" stopColor="#5B21B6" stopOpacity="1" />
            <Stop offset="90%" stopColor="#2E1065" stopOpacity="1" />
            <Stop offset="100%" stopColor="#1E1B4B" stopOpacity="1" />
          </RadialGradient>

          {/* Globe Ambient Glow Gradient */}
          <RadialGradient cx="50%" cy="50%" id="globeGlowGrad" r="50%">
            <Stop offset="0%" stopColor="#A855F7" stopOpacity="0.45" />
            <Stop offset="70%" stopColor="#7C3AED" stopOpacity="0.15" />
            <Stop offset="100%" stopColor="#4C1D95" stopOpacity="0" />
          </RadialGradient>

          {/* Orbit Ring Gradient */}
          <LinearGradient id="orbitGrad" x1="0%" x2="100%" y1="0%" y2="100%">
            <Stop offset="0%" stopColor="#DDD6FE" stopOpacity="0.85" />
            <Stop offset="40%" stopColor="#A855F7" stopOpacity="0.7" />
            <Stop offset="70%" stopColor="#6366F1" stopOpacity="0.4" />
            <Stop offset="100%" stopColor="#C4B5FD" stopOpacity="0.9" />
          </LinearGradient>

          {/* Bubble 'A' Gradient */}
          <LinearGradient id="bubbleAGrad" x1="0%" x2="100%" y1="0%" y2="100%">
            <Stop offset="0%" stopColor="#A855F7" stopOpacity="0.95" />
            <Stop offset="100%" stopColor="#6D28D9" stopOpacity="0.95" />
          </LinearGradient>

          {/* Bubble 'अ' Gradient */}
          <LinearGradient id="bubbleHindiGrad" x1="0%" x2="100%" y1="0%" y2="100%">
            <Stop offset="0%" stopColor="#9333EA" stopOpacity="0.95" />
            <Stop offset="100%" stopColor="#581C87" stopOpacity="0.95" />
          </LinearGradient>

          {/* Sparkle Star Gradient */}
          <LinearGradient id="starGrad" x1="0%" x2="100%" y1="0%" y2="100%">
            <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
            <Stop offset="60%" stopColor="#C084FC" stopOpacity="0.9" />
            <Stop offset="100%" stopColor="#A855F7" stopOpacity="0.6" />
          </LinearGradient>
        </Defs>

        {/* Ambient Outer Halo */}
        <Circle cx="72" cy="56" fill="url(#globeGlowGrad)" r="42" />

        {/* Back Half of Orbit Ellipse */}
        <G transform="rotate(-26, 72, 56)">
          <Ellipse
            cx="72"
            cy="56"
            rx="46"
            ry="19"
            stroke="url(#orbitGrad)"
            strokeDasharray="90 100"
            strokeDashoffset="15"
            strokeWidth="1.8"
          />
        </G>

        {/* Main Globe Sphere */}
        <Circle cx="72" cy="56" fill="url(#globeSphereGrad)" r="30" />

        {/* Continents & Landmass details on Globe */}
        <G opacity="0.65">
          {/* North/West continent cluster */}
          <Path
            d="M 56 42 Q 62 38 68 44 Q 72 41 77 46 Q 74 52 69 51 Q 65 54 60 50 Q 56 48 56 42 Z"
            fill="#E9D5FF"
          />
          {/* South/Center continent cluster */}
          <Path
            d="M 64 56 Q 70 54 75 58 Q 78 64 74 70 Q 70 73 66 69 Q 62 67 64 56 Z"
            fill="#DDD6FE"
          />
          {/* East island cluster */}
          <Path d="M 83 45 Q 89 44 91 49 Q 88 54 84 52 Q 81 48 83 45 Z" fill="#E9D5FF" />
          {/* Small archipelago dots */}
          <Circle cx="60" cy="62" fill="#DDD6FE" r="1.5" />
          <Circle cx="85" cy="60" fill="#E9D5FF" r="1.2" />
          <Circle cx="78" cy="40" fill="#E9D5FF" r="1.4" />
        </G>

        {/* Sphere Rim Highlight */}
        <Circle
          cx="72"
          cy="56"
          fill="none"
          r="29.5"
          stroke="rgba(233, 213, 255, 0.4)"
          strokeWidth="1"
        />

        {/* Front Half of Orbit Ellipse (Overlapping front of globe) */}
        <G transform="rotate(-26, 72, 56)">
          <Ellipse
            cx="72"
            cy="56"
            rx="46"
            ry="19"
            stroke="url(#orbitGrad)"
            strokeDasharray="80 120"
            strokeDashoffset="100"
            strokeWidth="2"
          />
        </G>

        {/* Top-Left Floating Bubble 'A' */}
        <G transform="translate(10, 10)">
          {/* Bubble Background */}
          <Rect
            fill="url(#bubbleAGrad)"
            height="26"
            rx="8"
            stroke="rgba(233, 213, 255, 0.5)"
            strokeWidth="1.2"
            width="26"
            x="0"
            y="0"
          />
          {/* Little tail pointer on bubble */}
          <Path d="M 19 25 L 23 29 L 22 25 Z" fill="#7C3AED" />
        </G>

        {/* Bottom-Right Floating Bubble 'अ' */}
        <G transform="translate(90, 52)">
          {/* Bubble Background */}
          <Rect
            fill="url(#bubbleHindiGrad)"
            height="27"
            rx="8"
            stroke="rgba(233, 213, 255, 0.5)"
            strokeWidth="1.2"
            width="28"
            x="0"
            y="0"
          />
          {/* Little tail pointer on bubble */}
          <Path d="M 5 26 L 2 30 L 7 26 Z" fill="#6D28D9" />
        </G>

        {/* Top-Right Sparkle Star */}
        <G transform="translate(112, 12)">
          <Path d="M 7 0 Q 7 7 14 7 Q 7 7 7 14 Q 7 7 0 7 Q 7 7 7 0 Z" fill="url(#starGrad)" />
        </G>

        {/* Small background star sparkle */}
        <G transform="translate(122, 28) scale(0.55)">
          <Path
            d="M 7 0 Q 7 7 14 7 Q 7 7 7 14 Q 7 7 0 7 Q 7 7 7 0 Z"
            fill="#DDD6FE"
            opacity="0.8"
          />
        </G>
      </Svg>

      {/* Floating Letters rendered natively for crisp typography */}
      <View pointerEvents="none" style={styles.bubbleATextWrapper}>
        <Text style={styles.bubbleAText}>A</Text>
      </View>

      <View pointerEvents="none" style={styles.bubbleHindiTextWrapper}>
        <Text style={styles.bubbleHindiText}>अ</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bubbleATextWrapper: {
    position: 'absolute',
    left: 10,
    top: 10,
    width: 26,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bubbleAText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
    textAlign: 'center',
    includeFontPadding: false,
  },
  bubbleHindiTextWrapper: {
    position: 'absolute',
    left: 90,
    top: 52,
    width: 28,
    height: 27,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bubbleHindiText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
    textAlign: 'center',
    includeFontPadding: false,
  },
});
