import React from 'react';
import Svg, {
  Defs,
  LinearGradient as SvgLinearGradient,
  Stop,
  Path,
  Circle,
} from 'react-native-svg';

interface NotificationBellIllustrationProps {
  width?: number;
  height?: number;
}

export function NotificationBellIllustration({
  width = 95,
  height = 95,
}: NotificationBellIllustrationProps) {
  return (
    <Svg height={height} viewBox="0 0 100 100" width={width}>
      <Defs>
        <SvgLinearGradient id="bellGrad" x1="0%" x2="100%" y1="0%" y2="100%">
          <Stop offset="0%" stopColor="#FFFFFF" />
          <Stop offset="25%" stopColor="#DDD6FE" />
          <Stop offset="65%" stopColor="#A855F7" />
          <Stop offset="100%" stopColor="#6D28D9" />
        </SvgLinearGradient>
        <SvgLinearGradient id="clapperGrad" x1="0%" x2="100%" y1="0%" y2="100%">
          <Stop offset="0%" stopColor="#F5D0FE" />
          <Stop offset="100%" stopColor="#9333EA" />
        </SvgLinearGradient>
        <SvgLinearGradient id="sparkleGrad" x1="0%" x2="100%" y1="0%" y2="100%">
          <Stop offset="0%" stopColor="#FFFFFF" />
          <Stop offset="100%" stopColor="#C084FC" />
        </SvgLinearGradient>
      </Defs>

      {/* Vibration / Sound Wave Particle Dots */}
      <Circle cx="86" cy="24" fill="url(#sparkleGrad)" r="3.2" />
      <Circle cx="90" cy="40" fill="url(#sparkleGrad)" opacity={0.85} r="2.2" />
      <Circle cx="12" cy="30" fill="url(#sparkleGrad)" opacity={0.75} r="2.8" />
      <Circle cx="16" cy="46" fill="url(#sparkleGrad)" opacity={0.65} r="2.2" />

      {/* Starburst Sparkle */}
      <Path
        d="M80 10 L82 17 L89 19 L82 21 L80 28 L78 21 L71 19 L78 17 Z"
        fill="#E879F9"
        opacity={0.9}
      />

      {/* Bell Clapper Bottom Ball */}
      <Circle cx="50" cy="74" fill="url(#clapperGrad)" r="7.5" stroke="#4C1D95" strokeWidth="1" />

      {/* Bell Main Body with 3D Curves */}
      <Path
        d="M50 18
           C42 18 36 28 34 44
           C32 58 24 64 22 66
           C20 68 22 70 26 70
           L74 70
           C78 70 80 68 78 66
           C76 64 68 58 66 44
           C64 28 58 18 50 18 Z"
        fill="url(#bellGrad)"
        stroke="#DDD6FE"
        strokeWidth="1.2"
      />

      {/* Bell Top Handle Ring */}
      <Path
        d="M44 18 C44 11 56 11 56 18"
        fill="none"
        stroke="#DDD6FE"
        strokeLinecap="round"
        strokeWidth="4"
      />

      {/* Bell Lower Lip Rim Highlight */}
      <Path
        d="M23 68 Q50 74 77 68"
        fill="none"
        stroke="#F5D0FE"
        strokeLinecap="round"
        strokeWidth="3.2"
      />

      {/* Inner Glow Highlight */}
      <Path
        d="M37 38 C35 52 30 60 27 64"
        fill="none"
        stroke="rgba(255, 255, 255, 0.45)"
        strokeLinecap="round"
        strokeWidth="2.2"
      />
    </Svg>
  );
}
