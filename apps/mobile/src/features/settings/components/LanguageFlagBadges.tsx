import React from 'react';
import { View, StyleSheet } from 'react-native';
import Svg, { Defs, ClipPath, Rect, Circle, Path, G, Line } from 'react-native-svg';

interface FlagProps {
  size?: number;
}

/**
 * Circular India Flag Badge (for English default / Hindi)
 */
export function IndiaFlagBadge({ size = 42 }: FlagProps) {
  const clipId = `indiaClip-${size}`;

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <Svg height={size} viewBox="0 0 42 42" width={size}>
        <Defs>
          <ClipPath id={clipId}>
            <Circle cx="21" cy="21" r="21" />
          </ClipPath>
        </Defs>

        <G clipPath={`url(#${clipId})`}>
          {/* Top Saffron Band */}
          <Rect fill="#FF9933" height="14" width="42" x="0" y="0" />
          {/* Middle White Band */}
          <Rect fill="#FFFFFF" height="14" width="42" x="0" y="14" />
          {/* Bottom Green Band */}
          <Rect fill="#138808" height="14" width="42" x="0" y="28" />

          {/* Ashoka Chakra (Navy Blue 24-spoke wheel) */}
          <Circle cx="21" cy="21" fill="none" r="4.8" stroke="#000080" strokeWidth="0.8" />
          <Circle cx="21" cy="21" fill="#000080" r="1.1" />

          {/* Chakra Spokes (8 symmetric crossing lines representing spokes) */}
          <Line stroke="#000080" strokeWidth="0.6" x1="21" x2="21" y1="16.2" y2="25.8" />
          <Line stroke="#000080" strokeWidth="0.6" x1="16.2" x2="25.8" y1="21" y2="21" />
          <Line stroke="#000080" strokeWidth="0.6" x1="17.6" x2="24.4" y1="17.6" y2="24.4" />
          <Line stroke="#000080" strokeWidth="0.6" x1="17.6" x2="24.4" y1="24.4" y2="17.6" />
          <Line stroke="#000080" strokeWidth="0.5" x1="19.2" x2="22.8" y1="16.4" y2="25.6" />
          <Line stroke="#000080" strokeWidth="0.5" x1="22.8" x2="19.2" y1="16.4" y2="25.6" />
          <Line stroke="#000080" strokeWidth="0.5" x1="16.4" x2="25.6" y1="19.2" y2="22.8" />
          <Line stroke="#000080" strokeWidth="0.5" x1="16.4" x2="25.6" y1="22.8" y2="19.2" />
        </G>

        {/* Outer Circular Rim */}
        <Circle
          cx="21"
          cy="21"
          fill="none"
          r="20.5"
          stroke="rgba(255, 255, 255, 0.15)"
          strokeWidth="1"
        />
      </Svg>
    </View>
  );
}

/**
 * Circular Spain Flag Badge (for Español)
 */
export function SpainFlagBadge({ size = 42 }: FlagProps) {
  const clipId = `spainClip-${size}`;

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <Svg height={size} viewBox="0 0 42 42" width={size}>
        <Defs>
          <ClipPath id={clipId}>
            <Circle cx="21" cy="21" r="21" />
          </ClipPath>
        </Defs>

        <G clipPath={`url(#${clipId})`}>
          {/* Top Red Band */}
          <Rect fill="#AA151B" height="10.5" width="42" x="0" y="0" />
          {/* Middle Gold Band (Double height) */}
          <Rect fill="#F1BF00" height="21" width="42" x="0" y="10.5" />
          {/* Bottom Red Band */}
          <Rect fill="#AA151B" height="10.5" width="42" x="0" y="31.5" />

          {/* Spanish Coat of Arms Emblem (Left-Center) */}
          <G transform="translate(13, 16)">
            {/* Crown */}
            <Path d="M 1 0 L 2 2 L 4 0 L 6 2 L 7 0 L 7 3 L 1 3 Z" fill="#AA151B" />
            {/* Shield Body */}
            <Path
              d="M 1 3 L 7 3 L 7 8 Q 7 11 4 12 Q 1 11 1 8 Z"
              fill="#AA151B"
              stroke="#F1BF00"
              strokeWidth="0.6"
            />
            {/* Shield Quarters */}
            <Rect fill="#FFFFFF" height="3" width="2" x="2" y="4" />
            <Rect fill="#AA151B" height="3" width="2" x="4" y="4" />
            <Rect fill="#F1BF00" height="3" width="2" x="2" y="7" />
            <Rect fill="#FFFFFF" height="3" width="2" x="4" y="7" />
            {/* Pillars */}
            <Rect fill="#FFFFFF" height="9" rx="0.5" width="1.2" x="-1.5" y="2" />
            <Rect fill="#FFFFFF" height="9" rx="0.5" width="1.2" x="8.3" y="2" />
          </G>
        </G>

        {/* Outer Circular Rim */}
        <Circle
          cx="21"
          cy="21"
          fill="none"
          r="20.5"
          stroke="rgba(255, 255, 255, 0.15)"
          strokeWidth="1"
        />
      </Svg>
    </View>
  );
}

/**
 * Circular Saudi Arabia Flag Badge (for العربية)
 */
export function SaudiFlagBadge({ size = 42 }: FlagProps) {
  const clipId = `saudiClip-${size}`;

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <Svg height={size} viewBox="0 0 42 42" width={size}>
        <Defs>
          <ClipPath id={clipId}>
            <Circle cx="21" cy="21" r="21" />
          </ClipPath>
        </Defs>

        <G clipPath={`url(#${clipId})`}>
          {/* Saudi Green Field */}
          <Rect fill="#006C35" height="42" width="42" x="0" y="0" />

          {/* Stylized Arabic Script Text */}
          <Path
            d="M 10 17 Q 13 14 16 17 Q 19 14 22 17 Q 25 13 28 17 Q 30 15 32 17 L 32 18 Q 29 16 26 18 Q 23 15 20 18 Q 17 15 14 18 Q 11 16 10 18 Z"
            fill="#FFFFFF"
          />
          <Path
            d="M 12 14 Q 14 12 16 14 M 20 13 Q 22 11 24 13 M 27 13 Q 29 11 31 13"
            stroke="#FFFFFF"
            strokeLinecap="round"
            strokeWidth="0.9"
          />

          {/* White Sword */}
          <Path
            d="M 11 23.5 L 30 23.5 M 13 22 L 13 25 M 10 23.5 L 12 23.5"
            stroke="#FFFFFF"
            strokeLinecap="round"
            strokeWidth="1.2"
          />
        </G>

        {/* Outer Circular Rim */}
        <Circle
          cx="21"
          cy="21"
          fill="none"
          r="20.5"
          stroke="rgba(255, 255, 255, 0.15)"
          strokeWidth="1"
        />
      </Svg>
    </View>
  );
}

/**
 * Circular France Flag Badge (for Français)
 */
export function FranceFlagBadge({ size = 42 }: FlagProps) {
  const clipId = `franceClip-${size}`;

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <Svg height={size} viewBox="0 0 42 42" width={size}>
        <Defs>
          <ClipPath id={clipId}>
            <Circle cx="21" cy="21" r="21" />
          </ClipPath>
        </Defs>

        <G clipPath={`url(#${clipId})`}>
          {/* Left Blue Band */}
          <Rect fill="#002654" height="42" width="14" x="0" y="0" />
          {/* Center White Band */}
          <Rect fill="#FFFFFF" height="42" width="14" x="14" y="0" />
          {/* Right Red Band */}
          <Rect fill="#CE1126" height="42" width="14" x="28" y="0" />
        </G>

        {/* Outer Circular Rim */}
        <Circle
          cx="21"
          cy="21"
          fill="none"
          r="20.5"
          stroke="rgba(255, 255, 255, 0.15)"
          strokeWidth="1"
        />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 999,
    overflow: 'hidden',
  },
});
