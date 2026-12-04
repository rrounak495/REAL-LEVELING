import React from 'react';
import { View, StyleSheet } from 'react-native';
import Svg, {
  Defs,
  LinearGradient,
  RadialGradient,
  Stop,
  Path,
  G,
  Circle,
  Polygon,
} from 'react-native-svg';

interface ProgressTrophyIllustrationProps {
  width?: number;
  height?: number;
}

export function ProgressTrophyIllustration({
  width = 140,
  height = 135,
}: ProgressTrophyIllustrationProps) {
  return (
    <View style={[styles.container, { width, height }]}>
      <Svg fill="none" height={height} viewBox="0 0 140 135" width={width}>
        <Defs>
          {/* Ambient Purple Glow */}
          <RadialGradient cx="50%" cy="45%" id="trophyAmbientGlow" r="50%">
            <Stop offset="0%" stopColor="#A855F7" stopOpacity="0.5" />
            <Stop offset="55%" stopColor="#7C3AED" stopOpacity="0.2" />
            <Stop offset="100%" stopColor="#4C1D95" stopOpacity="0" />
          </RadialGradient>

          {/* Trophy Cup Gradient */}
          <RadialGradient cx="40%" cy="32%" fx="35%" fy="25%" id="cupBodyGrad" r="65%">
            <Stop offset="0%" stopColor="#E9D5FF" stopOpacity="1" />
            <Stop offset="25%" stopColor="#C084FC" stopOpacity="1" />
            <Stop offset="65%" stopColor="#9333EA" stopOpacity="1" />
            <Stop offset="90%" stopColor="#6B21A8" stopOpacity="1" />
            <Stop offset="100%" stopColor="#3B0764" stopOpacity="1" />
          </RadialGradient>

          {/* Rim Gradient */}
          <LinearGradient id="rimGrad" x1="0%" x2="100%" y1="0%" y2="0%">
            <Stop offset="0%" stopColor="#C084FC" stopOpacity="0.8" />
            <Stop offset="35%" stopColor="#FAF5FF" stopOpacity="1" />
            <Stop offset="70%" stopColor="#C084FC" stopOpacity="0.9" />
            <Stop offset="100%" stopColor="#7E22CE" stopOpacity="0.8" />
          </LinearGradient>

          {/* Handle Left Gradient */}
          <LinearGradient id="handleLeftGrad" x1="100%" x2="0%" y1="0%" y2="100%">
            <Stop offset="0%" stopColor="#E9D5FF" stopOpacity="1" />
            <Stop offset="50%" stopColor="#A855F7" stopOpacity="1" />
            <Stop offset="100%" stopColor="#581C87" stopOpacity="1" />
          </LinearGradient>

          {/* Handle Right Gradient */}
          <LinearGradient id="handleRightGrad" x1="0%" x2="100%" y1="0%" y2="100%">
            <Stop offset="0%" stopColor="#E9D5FF" stopOpacity="1" />
            <Stop offset="50%" stopColor="#A855F7" stopOpacity="1" />
            <Stop offset="100%" stopColor="#581C87" stopOpacity="1" />
          </LinearGradient>

          {/* Stem & Base Gradient */}
          <LinearGradient id="stemGrad" x1="0%" x2="100%" y1="0%" y2="0%">
            <Stop offset="0%" stopColor="#6B21A8" stopOpacity="1" />
            <Stop offset="40%" stopColor="#D8B4FE" stopOpacity="1" />
            <Stop offset="80%" stopColor="#7E22CE" stopOpacity="1" />
            <Stop offset="100%" stopColor="#3B0764" stopOpacity="1" />
          </LinearGradient>

          {/* Pedestal Rock Gradients */}
          <LinearGradient id="rockFace1" x1="0%" x2="100%" y1="0%" y2="100%">
            <Stop offset="0%" stopColor="#4C1D95" stopOpacity="0.9" />
            <Stop offset="100%" stopColor="#1E1035" stopOpacity="0.95" />
          </LinearGradient>
          <LinearGradient id="rockFace2" x1="0%" x2="0%" y1="0%" y2="100%">
            <Stop offset="0%" stopColor="#6D28D9" stopOpacity="0.95" />
            <Stop offset="100%" stopColor="#2E1065" stopOpacity="1" />
          </LinearGradient>
          <LinearGradient id="rockFace3" x1="100%" x2="0%" y1="0%" y2="100%">
            <Stop offset="0%" stopColor="#3B0764" stopOpacity="0.9" />
            <Stop offset="100%" stopColor="#0F081D" stopOpacity="1" />
          </LinearGradient>

          {/* Sparkle Star Gradient */}
          <LinearGradient id="starGlow" x1="0%" x2="100%" y1="0%" y2="100%">
            <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
            <Stop offset="50%" stopColor="#E9D5FF" stopOpacity="0.9" />
            <Stop offset="100%" stopColor="#C084FC" stopOpacity="0.7" />
          </LinearGradient>
        </Defs>

        {/* Ambient Glow */}
        <Circle cx="72" cy="55" fill="url(#trophyAmbientGlow)" r="55" />

        {/* Rock Pedestal / Mountain Peak */}
        <G opacity={0.95}>
          {/* Back rock facets */}
          <Polygon fill="url(#rockFace1)" points="22,130 52,98 88,102 124,130" />
          {/* Main front facets */}
          <Polygon fill="url(#rockFace2)" points="35,135 62,96 82,97 68,135" />
          <Polygon fill="url(#rockFace3)" points="68,135 82,97 106,104 118,135" />
          <Polygon fill="url(#rockFace1)" points="12,135 35,135 62,96 52,98" />
          {/* Rock edge highlights */}
          <Path
            d="M52,98 L62,96 L82,97 L106,104"
            stroke="#A855F7"
            strokeOpacity="0.6"
            strokeWidth="1.2"
          />
        </G>

        {/* Pedestal Platform (under trophy) */}
        <Polygon
          fill="#581C87"
          points="56,95 88,95 94,103 50,103"
          stroke="#C084FC"
          strokeOpacity="0.5"
          strokeWidth="0.8"
        />

        {/* Trophy Base */}
        <Path
          d="M54,92 C54,90 60,88 72,88 C84,88 90,90 90,92 L88,96 L56,96 Z"
          fill="url(#stemGrad)"
        />

        {/* Trophy Stem */}
        <Path d="M67,73 L77,73 L76,89 L68,89 Z" fill="url(#stemGrad)" />
        {/* Stem connector knop */}
        <Circle cx="72" cy="73" fill="#E9D5FF" opacity={0.9} r="4.5" />
        <Circle cx="72" cy="73" fill="#9333EA" r="3.5" />

        {/* Left Handle */}
        <Path
          d="M52,38 C41,38 34,47 34,56 C34,65 42,72 52,70 L53,66 C45,67 38,62 38,56 C38,49 43,42 52,42 Z"
          fill="url(#handleLeftGrad)"
        />

        {/* Right Handle */}
        <Path
          d="M92,38 C103,38 110,47 110,56 C110,65 102,72 92,70 L91,66 C99,67 106,62 106,56 C106,49 101,42 92,42 Z"
          fill="url(#handleRightGrad)"
        />

        {/* Trophy Cup Body */}
        <Path d="M48,32 C48,58 56,74 72,74 C88,74 96,58 96,32 Z" fill="url(#cupBodyGrad)" />

        {/* Cup Specular / Rim Highlight */}
        <Path
          d="M47,32 C47,29 58,27 72,27 C86,27 97,29 97,32 C97,35 86,37 72,37 C58,37 47,35 47,32 Z"
          fill="url(#rimGrad)"
          stroke="#FAF5FF"
          strokeWidth="0.8"
        />

        {/* Embossed Star on Cup */}
        <Path
          d="M72,42 L74,48 L80,48.5 L75.5,52.5 L77,58.5 L72,55.5 L67,58.5 L68.5,52.5 L64,48.5 L70,48 Z"
          fill="#FAF5FF"
          opacity={0.85}
        />

        {/* Floating Sparkle Stars */}
        {/* Top-Right Big Sparkle */}
        <G transform="translate(116, 22)">
          <Path d="M0,-8 Q1,-1 8,0 Q1,1 0,8 Q-1,1 -8,0 Q-1,-1 0,-8 Z" fill="url(#starGlow)" />
          <Circle cx="0" cy="0" fill="#FFFFFF" r="1.5" />
        </G>

        {/* Left Small Sparkle */}
        <G transform="translate(24, 46)">
          <Path
            d="M0,-5 Q0.8,-0.8 5,0 Q0.8,0.8 0,5 Q-0.8,0.8 -5,0 Q-0.8,-0.8 0,-5 Z"
            fill="url(#starGlow)"
            opacity={0.9}
          />
        </G>

        {/* Upper-Right Small Sparkle */}
        <G transform="translate(100, 10)">
          <Path
            d="M0,-4 Q0.6,-0.6 4,0 Q0.6,0.6 0,4 Q-0.6,0.6 -4,0 Q-0.6,-0.6 0,-4 Z"
            fill="url(#starGlow)"
            opacity={0.8}
          />
        </G>

        {/* Lower Right Tiny Sparkle */}
        <G transform="translate(118, 70)">
          <Path
            d="M0,-4 Q0.6,-0.6 4,0 Q0.6,0.6 0,4 Q-0.6,0.6 -4,0 Q-0.6,-0.6 0,-4 Z"
            fill="url(#starGlow)"
            opacity={0.7}
          />
        </G>
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
