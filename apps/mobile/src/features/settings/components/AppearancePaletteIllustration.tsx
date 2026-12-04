import React from 'react';
import Svg, {
  Defs,
  LinearGradient as SvgLinearGradient,
  RadialGradient as SvgRadialGradient,
  Stop,
  Path,
  Circle,
  G,
  Ellipse,
} from 'react-native-svg';

interface AppearancePaletteIllustrationProps {
  width?: number;
  height?: number;
  isLight?: boolean;
}

export function AppearancePaletteIllustration({
  width = 100,
  height = 100,
  isLight = false,
}: AppearancePaletteIllustrationProps) {
  return (
    <Svg height={height} viewBox="0 0 100 100" width={width}>
      <Defs>
        {/* Main 3D Palette Gradient */}
        <SvgLinearGradient id="paletteGrad" x1="15%" x2="85%" y1="10%" y2="90%">
          <Stop offset="0%" stopColor={isLight ? '#F5D0FE' : '#E9D5FF'} />
          <Stop offset="25%" stopColor="#C084FC" />
          <Stop offset="60%" stopColor="#9333EA" />
          <Stop offset="100%" stopColor="#6B21A8" />
        </SvgLinearGradient>

        {/* Ambient Glow */}
        <SvgRadialGradient cx="50%" cy="50%" id="ambientGlow" rx="50%" ry="50%">
          <Stop offset="0%" stopColor="#C084FC" stopOpacity={0.35} />
          <Stop offset="100%" stopColor="#7E22CE" stopOpacity={0} />
        </SvgRadialGradient>

        {/* Paint Spot Gradients */}
        <SvgLinearGradient id="paintSpot1" x1="0%" x2="100%" y1="0%" y2="100%">
          <Stop offset="0%" stopColor="#FFFFFF" />
          <Stop offset="100%" stopColor="#F3E8FF" />
        </SvgLinearGradient>

        <SvgLinearGradient id="paintSpot2" x1="0%" x2="100%" y1="0%" y2="100%">
          <Stop offset="0%" stopColor="#60A5FA" />
          <Stop offset="100%" stopColor="#2563EB" />
        </SvgLinearGradient>

        <SvgLinearGradient id="paintSpot3" x1="0%" x2="100%" y1="0%" y2="100%">
          <Stop offset="0%" stopColor="#4ADE80" />
          <Stop offset="100%" stopColor="#16A34A" />
        </SvgLinearGradient>

        <SvgLinearGradient id="paintSpot4" x1="0%" x2="100%" y1="0%" y2="100%">
          <Stop offset="0%" stopColor="#FCD34D" />
          <Stop offset="100%" stopColor="#D97706" />
        </SvgLinearGradient>

        <SvgLinearGradient id="sparkleGrad" x1="0%" x2="100%" y1="0%" y2="100%">
          <Stop offset="0%" stopColor="#FFFFFF" />
          <Stop offset="100%" stopColor="#DDD6FE" />
        </SvgLinearGradient>
      </Defs>

      {/* Ambient background glow circle */}
      <Circle cx="50" cy="50" fill="url(#ambientGlow)" r="46" />

      {/* Starburst Sparkle 1 (Top Right) */}
      <Path
        d="M86 10 L88 18 L96 20 L88 22 L86 30 L84 22 L76 20 L84 18 Z"
        fill="url(#sparkleGrad)"
        opacity={0.95}
      />

      {/* Tiny Sparkle Dot */}
      <Circle cx="94" cy="38" fill="#F5D0FE" opacity={0.8} r="1.8" />
      <Circle cx="16" cy="24" fill="#E9D5FF" opacity={0.7} r="2.2" />

      {/* Main Artist Palette 3D Shape */}
      <G transform="rotate(-10 50 50)">
        {/* Soft Drop Shadow beneath palette */}
        <Path
          d="M50 16
             C68 16 84 26 86 46
             C87 56 82 64 74 68
             C68 71 66 78 70 84
             C72 87 68 90 62 88
             C48 84 32 86 22 76
             C12 66 14 38 28 24
             C35 18 42 16 50 16 Z"
          fill="rgba(0,0,0,0.25)"
          transform="translate(2, 4)"
        />

        {/* Base Palette Body */}
        <Path
          d="M50 16
             C68 16 84 26 86 46
             C87 56 82 64 74 68
             C68 71 66 78 70 84
             C72 87 68 90 62 88
             C48 84 32 86 22 76
             C12 66 14 38 28 24
             C35 18 42 16 50 16 Z"
          fill="url(#paletteGrad)"
          stroke="#F3E8FF"
          strokeWidth="1.2"
        />

        {/* Thumb Hole */}
        <Ellipse
          cx="68"
          cy="48"
          fill={isLight ? '#E9D5FF' : '#1A0B2E'}
          rx="6"
          ry="9"
          stroke="rgba(255,255,255,0.4)"
          strokeWidth="1"
          transform="rotate(15 68 48)"
        />

        {/* Paint Spots */}
        {/* Spot 1: Top-Left White/Light Lavender */}
        <Circle cx="34" cy="30" fill="url(#paintSpot1)" opacity={0.95} r="5" />
        <Circle cx="32.5" cy="28.5" fill="#FFFFFF" r="1.5" />

        {/* Spot 2: Middle-Left Deep Purple */}
        <Circle cx="26" cy="46" fill={isLight ? '#A855F7' : '#3B0764'} opacity={0.9} r="4.5" />
        <Circle cx="24.5" cy="44.5" fill="#DDD6FE" r="1.2" />

        {/* Spot 3: Bottom-Left Lavender */}
        <Circle cx="34" cy="62" fill="#E9D5FF" opacity={0.95} r="5.2" />
        <Circle cx="32.5" cy="60.5" fill="#FFFFFF" r="1.5" />

        {/* Spot 4: Bottom Center Violet */}
        <Circle cx="48" cy="72" fill="#C084FC" opacity={0.9} r="4" />
        <Circle cx="46.8" cy="70.8" fill="#FFFFFF" r="1.2" />

        {/* 3D Highlight Curve */}
        <Path
          d="M34 22 C48 18 68 20 78 30"
          fill="none"
          stroke="rgba(255, 255, 255, 0.55)"
          strokeLinecap="round"
          strokeWidth="2"
        />
      </G>
    </Svg>
  );
}
