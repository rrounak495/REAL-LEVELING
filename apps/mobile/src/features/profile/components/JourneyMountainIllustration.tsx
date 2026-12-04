import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Stop, Path, G, Circle } from 'react-native-svg';

interface JourneyMountainIllustrationProps {
  width?: number;
  height?: number;
}

export function JourneyMountainIllustration({
  width = 160,
  height = 90,
}: JourneyMountainIllustrationProps) {
  return (
    <View pointerEvents="none" style={[styles.container, { width, height }]}>
      <Svg fill="none" height={height} viewBox="0 0 160 90" width={width}>
        <Defs>
          {/* Mountain Gradient 1 (Back) */}
          <LinearGradient id="backRidgeGrad" x1="0%" x2="0%" y1="0%" y2="100%">
            <Stop offset="0%" stopColor="#4C1D95" stopOpacity="0.4" />
            <Stop offset="100%" stopColor="#1E1035" stopOpacity="0.05" />
          </LinearGradient>

          {/* Mountain Gradient 2 (Front) */}
          <LinearGradient id="frontRidgeGrad" x1="0%" x2="0%" y1="0%" y2="100%">
            <Stop offset="0%" stopColor="#6D28D9" stopOpacity="0.5" />
            <Stop offset="100%" stopColor="#0F081D" stopOpacity="0.2" />
          </LinearGradient>

          {/* Summit Glow */}
          <RadialGradient cx="50%" cy="50%" id="summitGlow" r="50%">
            <Stop offset="0%" stopColor="#A855F7" stopOpacity="0.6" />
            <Stop offset="100%" stopColor="#7C3AED" stopOpacity="0" />
          </RadialGradient>
        </Defs>

        {/* Subtle background stars/dots */}
        <Circle cx="120" cy="18" fill="#C4B5FD" opacity={0.6} r="1" />
        <Circle cx="145" cy="12" fill="#E9D5FF" opacity={0.7} r="1.5" />
        <Circle cx="95" cy="24" fill="#C4B5FD" opacity={0.4} r="0.8" />

        {/* Back Ridge */}
        <Path d="M0,75 Q35,50 65,58 T130,28 T160,50 L160,90 L0,90 Z" fill="url(#backRidgeGrad)" />

        {/* Front Ridge Leading to Peak */}
        <Path
          d="M20,90 Q60,70 95,65 Q125,52 140,25 L160,35 L160,90 Z"
          fill="url(#frontRidgeGrad)"
        />

        {/* Summit Glow & Flag */}
        <G transform="translate(138, 14)">
          <Circle cx="2" cy="8" fill="url(#summitGlow)" r="12" />
          {/* Flagpole */}
          <Path d="M2,4 L2,18" stroke="#E9D5FF" strokeLinecap="round" strokeWidth="1.2" />
          {/* Flag */}
          <Path d="M2 4 L10 7 L2 10 Z" fill="#C084FC" />
        </G>

        {/* Winding Trail with Glowing Dashes */}
        <Path
          d="M10,88 C50,84 75,76 95,66 C115,56 128,42 140,26"
          stroke="#C084FC"
          strokeDasharray={[3, 4]}
          strokeOpacity={0.75}
          strokeWidth="1.5"
        />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    justifyContent: 'flex-end',
    alignItems: 'flex-end',
  },
});
