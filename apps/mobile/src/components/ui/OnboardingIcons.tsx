/**
 * src/components/ui/onboarding-icons/OnboardingIcons.tsx
 *
 * Inline SVG icon components for the onboarding flow.
 * Each SVG is hand-converted from the source .svg files to react-native-svg
 * TSX components. They accept a `color` prop so selected/unselected states
 * can tint via theme colors.
 *
 * NOTE: These require react-native-svg native module. If the native module
 * is not available (old dev client), they fall back to an emoji.
 */
import React from 'react';
import { View, Text } from 'react-native';

// Try to import react-native-svg. If not available, fall back gracefully.
let Svg: any,
  Circle: any,
  Path: any,
  Line: any,
  Rect: any,
  Defs: any,
  LinearGradient: any,
  RadialGradient: any,
  Stop: any,
  Ellipse: any,
  Polygon: any;
try {
  const svgModule = require('react-native-svg');
  Svg = svgModule.Svg || svgModule.default;
  Circle = svgModule.Circle;
  Path = svgModule.Path;
  Line = svgModule.Line;
  Rect = svgModule.Rect;
  Defs = svgModule.Defs;
  LinearGradient = svgModule.LinearGradient;
  RadialGradient = svgModule.RadialGradient;
  Stop = svgModule.Stop;
  Ellipse = svgModule.Ellipse;
  Polygon = svgModule.Polygon;
} catch {
  // Native module not available — use fallback (will render emoji)
  Svg = null;
}

interface IconProps {
  color?: string;
  size?: number;
  fallback?: string;
  selected?: boolean;
}

function FallbackEmoji({ emoji, size }: { emoji: string; size: number }) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontSize: size * 0.8 }}>{emoji}</Text>
    </View>
  );
}

// ── Hunter Male ──────────────────────────────────────────────────────────────
export function HunterMaleIcon({ color, size = 76, fallback = '♂️', selected }: IconProps) {
  if (!Svg) return <FallbackEmoji emoji={fallback} size={size} />;
  const isSelected =
    selected !== undefined ? selected : color ? color !== '#94a3b8' && color !== '#6b7280' : true;
  const glowOpacity = isSelected ? 1 : 0.6;

  return (
    <Svg fill="none" height={size} viewBox="0 0 100 100" width={size}>
      <Defs>
        <RadialGradient cx="50%" cy="50%" id="m_bg" r="50%">
          <Stop offset="0%" stopColor="#0e1738" stopOpacity={0.95} />
          <Stop offset="65%" stopColor="#080c22" stopOpacity={0.95} />
          <Stop offset="100%" stopColor="#040510" stopOpacity={1} />
        </RadialGradient>
        <LinearGradient id="m_rim" x1="0%" x2="100%" y1="0%" y2="100%">
          <Stop offset="0%" stopColor="#38bdf8" stopOpacity={0.75} />
          <Stop offset="25%" stopColor="#818cf8" stopOpacity={0.4} />
          <Stop offset="70%" stopColor="#1e1b4b" stopOpacity={0.25} />
          <Stop offset="100%" stopColor="#00d4ff" stopOpacity={0.9} />
        </LinearGradient>
        <LinearGradient id="m_inner_rim" x1="0%" x2="100%" y1="100%" y2="0%">
          <Stop offset="0%" stopColor="#38bdf8" stopOpacity={0.35} />
          <Stop offset="100%" stopColor="#c084fc" stopOpacity={0.15} />
        </LinearGradient>
        <LinearGradient id="m_bracket" x1="0%" x2="0%" y1="0%" y2="100%">
          <Stop offset="0%" stopColor="#818cf8" stopOpacity={0.1} />
          <Stop offset="50%" stopColor="#00d4ff" stopOpacity={1} />
          <Stop offset="100%" stopColor="#a855f7" stopOpacity={0.2} />
        </LinearGradient>
        <RadialGradient cx="50%" cy="50%" id="m_flare" r="50%">
          <Stop offset="0%" stopColor="#ffffff" stopOpacity={1} />
          <Stop offset="20%" stopColor="#38bdf8" stopOpacity={0.95} />
          <Stop offset="55%" stopColor="#1d4ed8" stopOpacity={0.5} />
          <Stop offset="100%" stopColor="#040510" stopOpacity={0} />
        </RadialGradient>
        <LinearGradient id="m_body" x1="15%" x2="85%" y1="85%" y2="15%">
          <Stop offset="0%" stopColor="#c084fc" />
          <Stop offset="22%" stopColor="#60a5fa" />
          <Stop offset="55%" stopColor="#00d4ff" />
          <Stop offset="100%" stopColor="#38bdf8" />
        </LinearGradient>
        <LinearGradient id="m_core" x1="15%" x2="85%" y1="85%" y2="15%">
          <Stop offset="0%" stopColor="#ffffff" stopOpacity={0.95} />
          <Stop offset="25%" stopColor="#f0f9ff" stopOpacity={0.95} />
          <Stop offset="60%" stopColor="#bae6fd" stopOpacity={0.95} />
          <Stop offset="100%" stopColor="#ffffff" stopOpacity={1} />
        </LinearGradient>
        <LinearGradient id="m_arrow" x1="0%" x2="100%" y1="100%" y2="0%">
          <Stop offset="0%" stopColor="#1d4ed8" />
          <Stop offset="40%" stopColor="#00d4ff" />
          <Stop offset="100%" stopColor="#93c5fd" />
        </LinearGradient>
      </Defs>

      {/* Outer badge circular base */}
      <Circle cx="50" cy="49" fill="url(#m_bg)" r="44.5" />
      <Circle cx="50" cy="49" r="44" stroke="url(#m_rim)" strokeWidth="1.3" />
      <Circle cx="50" cy="49" opacity={0.5} r="39.5" stroke="url(#m_inner_rim)" strokeWidth="0.8" />

      {/* Side neon bracket arcs */}
      <Path
        d="M 8.5 35 A 44.5 44.5 0 0 0 8.5 63"
        fill="none"
        stroke="url(#m_bracket)"
        strokeLinecap="round"
        strokeWidth="2.5"
      />
      <Path
        d="M 6 42 A 44.5 44.5 0 0 0 6 56"
        fill="none"
        opacity={0.8 * glowOpacity}
        stroke="#c084fc"
        strokeLinecap="round"
        strokeWidth="1.6"
      />
      <Path
        d="M 91.5 35 A 44.5 44.5 0 0 1 91.5 63"
        fill="none"
        stroke="url(#m_bracket)"
        strokeLinecap="round"
        strokeWidth="2.5"
      />
      <Path
        d="M 94 42 A 44.5 44.5 0 0 1 94 56"
        fill="none"
        opacity={0.8 * glowOpacity}
        stroke="#c084fc"
        strokeLinecap="round"
        strokeWidth="1.6"
      />

      {/* Bottom Laser Flare */}
      <Ellipse cx="50" cy="92.5" fill="url(#m_flare)" opacity={glowOpacity} rx="32" ry="6" />
      <Ellipse cx="50" cy="92.5" fill="#ffffff" opacity={0.95 * glowOpacity} rx="16" ry="2.2" />

      {/* Male Glyph: Aura Layers */}
      <Circle
        cx="41"
        cy="58"
        fill="none"
        opacity={0.22 * glowOpacity}
        r="19"
        stroke="#1d4ed8"
        strokeWidth="15"
      />
      <Line
        opacity={0.22 * glowOpacity}
        stroke="#1d4ed8"
        strokeLinecap="round"
        strokeWidth="15"
        x1="54"
        x2="69"
        y1="45"
        y2="30"
      />
      <Circle
        cx="41"
        cy="58"
        fill="none"
        opacity={0.32 * glowOpacity}
        r="19"
        stroke="#00d4ff"
        strokeWidth="9"
      />
      <Line
        opacity={0.32 * glowOpacity}
        stroke="#00d4ff"
        strokeLinecap="round"
        strokeWidth="9"
        x1="54"
        x2="69"
        y1="45"
        y2="30"
      />

      {/* Male Glyph: Main Body */}
      <Circle cx="41" cy="58" fill="none" r="19" stroke="url(#m_body)" strokeWidth="7.2" />
      <Line
        stroke="url(#m_body)"
        strokeLinecap="butt"
        strokeWidth="7.2"
        x1="54"
        x2="71"
        y1="45"
        y2="28"
      />

      {/* Male Glyph: Arrowhead */}
      <Polygon
        fill="url(#m_arrow)"
        points="84.5,14.5 63,20.5 71,28.5 79,36.5"
        stroke="#93c5fd"
        strokeWidth="0.8"
      />

      {/* Male Glyph: Inner Highlight Core */}
      <Circle cx="41" cy="58" fill="none" r="19" stroke="url(#m_core)" strokeWidth="3" />
      <Line
        stroke="url(#m_core)"
        strokeLinecap="butt"
        strokeWidth="3"
        x1="54"
        x2="70"
        y1="45"
        y2="29"
      />

      {/* Specular Glint on Arrowhead */}
      <Polygon fill="#ffffff" opacity={0.55 * glowOpacity} points="83.5,15.5 65,21 70,25 76,31" />
      <Circle cx="83.5" cy="15.5" fill="#ffffff" opacity={glowOpacity} r="1.5" />
    </Svg>
  );
}

// ── Hunter Female ────────────────────────────────────────────────────────────
export function HunterFemaleIcon({ color, size = 76, fallback = '♀️', selected }: IconProps) {
  if (!Svg) return <FallbackEmoji emoji={fallback} size={size} />;
  const isSelected =
    selected !== undefined ? selected : color ? color !== '#94a3b8' && color !== '#6b7280' : true;
  const glowOpacity = isSelected ? 1 : 0.6;

  return (
    <Svg fill="none" height={size} viewBox="0 0 100 100" width={size}>
      <Defs>
        <RadialGradient cx="50%" cy="50%" id="f_bg" r="50%">
          <Stop offset="0%" stopColor="#280e38" stopOpacity={0.95} />
          <Stop offset="65%" stopColor="#160820" stopOpacity={0.95} />
          <Stop offset="100%" stopColor="#0a030f" stopOpacity={1} />
        </RadialGradient>
        <LinearGradient id="f_rim" x1="0%" x2="100%" y1="0%" y2="100%">
          <Stop offset="0%" stopColor="#f472b6" stopOpacity={0.8} />
          <Stop offset="25%" stopColor="#c084fc" stopOpacity={0.45} />
          <Stop offset="70%" stopColor="#3b0764" stopOpacity={0.25} />
          <Stop offset="100%" stopColor="#f43f5e" stopOpacity={0.9} />
        </LinearGradient>
        <LinearGradient id="f_inner_rim" x1="0%" x2="100%" y1="100%" y2="0%">
          <Stop offset="0%" stopColor="#f472b6" stopOpacity={0.4} />
          <Stop offset="100%" stopColor="#a855f7" stopOpacity={0.2} />
        </LinearGradient>
        <LinearGradient id="f_bracket" x1="0%" x2="0%" y1="0%" y2="100%">
          <Stop offset="0%" stopColor="#a855f7" stopOpacity={0.1} />
          <Stop offset="50%" stopColor="#f43f5e" stopOpacity={1} />
          <Stop offset="100%" stopColor="#ec4899" stopOpacity={0.2} />
        </LinearGradient>
        <RadialGradient cx="50%" cy="50%" id="f_flare" r="50%">
          <Stop offset="0%" stopColor="#ffffff" stopOpacity={1} />
          <Stop offset="20%" stopColor="#f43f5e" stopOpacity={0.95} />
          <Stop offset="55%" stopColor="#a21caf" stopOpacity={0.5} />
          <Stop offset="100%" stopColor="#0a030f" stopOpacity={0} />
        </RadialGradient>
        <LinearGradient id="f_body" x1="0%" x2="0%" y1="0%" y2="100%">
          <Stop offset="0%" stopColor="#fdf4ff" />
          <Stop offset="18%" stopColor="#f472b6" />
          <Stop offset="55%" stopColor="#e879f9" />
          <Stop offset="85%" stopColor="#c084fc" />
          <Stop offset="100%" stopColor="#a855f7" />
        </LinearGradient>
        <LinearGradient id="f_core" x1="0%" x2="0%" y1="0%" y2="100%">
          <Stop offset="0%" stopColor="#ffffff" stopOpacity={1} />
          <Stop offset="35%" stopColor="#fdf4ff" stopOpacity={0.95} />
          <Stop offset="75%" stopColor="#fae8ff" stopOpacity={0.9} />
          <Stop offset="100%" stopColor="#ffffff" stopOpacity={0.95} />
        </LinearGradient>
      </Defs>

      {/* Outer badge circular base */}
      <Circle cx="50" cy="49" fill="url(#f_bg)" r="44.5" />
      <Circle cx="50" cy="49" r="44" stroke="url(#f_rim)" strokeWidth="1.3" />
      <Circle cx="50" cy="49" opacity={0.5} r="39.5" stroke="url(#f_inner_rim)" strokeWidth="0.8" />

      {/* Side neon bracket arcs */}
      <Path
        d="M 8.5 35 A 44.5 44.5 0 0 0 8.5 63"
        fill="none"
        stroke="url(#f_bracket)"
        strokeLinecap="round"
        strokeWidth="2.5"
      />
      <Path
        d="M 6 42 A 44.5 44.5 0 0 0 6 56"
        fill="none"
        opacity={0.8 * glowOpacity}
        stroke="#f472b6"
        strokeLinecap="round"
        strokeWidth="1.6"
      />
      <Path
        d="M 91.5 35 A 44.5 44.5 0 0 1 91.5 63"
        fill="none"
        stroke="url(#f_bracket)"
        strokeLinecap="round"
        strokeWidth="2.5"
      />
      <Path
        d="M 94 42 A 44.5 44.5 0 0 1 94 56"
        fill="none"
        opacity={0.8 * glowOpacity}
        stroke="#f472b6"
        strokeLinecap="round"
        strokeWidth="1.6"
      />

      {/* Bottom Laser Flare */}
      <Ellipse cx="50" cy="92.5" fill="url(#f_flare)" opacity={glowOpacity} rx="32" ry="6" />
      <Ellipse cx="50" cy="92.5" fill="#ffffff" opacity={0.95 * glowOpacity} rx="16" ry="2.2" />

      {/* Female Glyph: Soft Outer Aura */}
      <Circle
        cx="50"
        cy="38"
        fill="none"
        opacity={0.22 * glowOpacity}
        r="19"
        stroke="#701a75"
        strokeWidth="15"
      />
      <Line
        opacity={0.22 * glowOpacity}
        stroke="#701a75"
        strokeLinecap="square"
        strokeWidth="15"
        x1="50"
        x2="50"
        y1="56"
        y2="83"
      />
      <Line
        opacity={0.22 * glowOpacity}
        stroke="#701a75"
        strokeLinecap="square"
        strokeWidth="15"
        x1="35"
        x2="65"
        y1="69"
        y2="69"
      />

      <Circle
        cx="50"
        cy="38"
        fill="none"
        opacity={0.32 * glowOpacity}
        r="19"
        stroke="#f43f5e"
        strokeWidth="9"
      />
      <Line
        opacity={0.32 * glowOpacity}
        stroke="#f43f5e"
        strokeLinecap="square"
        strokeWidth="9"
        x1="50"
        x2="50"
        y1="56"
        y2="83"
      />
      <Line
        opacity={0.32 * glowOpacity}
        stroke="#f43f5e"
        strokeLinecap="square"
        strokeWidth="9"
        x1="35"
        x2="65"
        y1="69"
        y2="69"
      />

      {/* Female Glyph: Main Body */}
      <Circle cx="50" cy="38" fill="none" r="19" stroke="url(#f_body)" strokeWidth="7.2" />
      <Line
        stroke="url(#f_body)"
        strokeLinecap="square"
        strokeWidth="7.2"
        x1="50"
        x2="50"
        y1="56"
        y2="83"
      />
      <Line
        stroke="url(#f_body)"
        strokeLinecap="square"
        strokeWidth="7.2"
        x1="35"
        x2="65"
        y1="69"
        y2="69"
      />

      {/* Female Glyph: Inner Highlight Core */}
      <Circle cx="50" cy="38" fill="none" r="19" stroke="url(#f_core)" strokeWidth="3" />
      <Line
        stroke="url(#f_core)"
        strokeLinecap="square"
        strokeWidth="3"
        x1="50"
        x2="50"
        y1="56"
        y2="83"
      />
      <Line
        stroke="url(#f_core)"
        strokeLinecap="square"
        strokeWidth="3"
        x1="35"
        x2="65"
        y1="69"
        y2="69"
      />

      {/* Top specular highlight on circle */}
      <Path
        d="M 40 21 A 19 19 0 0 1 60 21"
        fill="none"
        opacity={0.6 * glowOpacity}
        stroke="#ffffff"
        strokeLinecap="round"
        strokeWidth="1.8"
      />
    </Svg>
  );
}

// ── Goal: Muscle Gain (💪) ────────────────────────────────────────────────
export function GoalMuscleIcon({ color = '#fff', size = 32, fallback = '💪' }: IconProps) {
  if (!Svg) return <FallbackEmoji emoji={fallback} size={size} />;
  return (
    <Svg fill="none" height={size} viewBox="0 0 100 100" width={size}>
      <Path
        d="M20 70 C20 55 26 50 34 50 C34 40 42 32 52 34 C64 36 68 46 64 56 C74 54 82 60 82 70 L82 78 L20 78 Z"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="4"
      />
      <Path d="M20 70 L12 66" stroke={color} strokeLinecap="round" strokeWidth="4" />
      <Path d="M12 66 L12 54" stroke={color} strokeLinecap="round" strokeWidth="4" />
    </Svg>
  );
}

// ── Goal: Weight Loss / Fire (🔥) ────────────────────────────────────────────
export function GoalFireIcon({ color = '#fff', size = 32, fallback = '🔥' }: IconProps) {
  if (!Svg) return <FallbackEmoji emoji={fallback} size={size} />;
  return (
    <Svg fill="none" height={size} viewBox="0 0 100 100" width={size}>
      <Path
        d="M50 10 C56 26 70 32 70 52 C70 70 58 82 44 82 C28 82 18 70 20 54 C22 62 28 66 32 64 C28 54 30 42 40 34 C40 44 44 46 48 44 C42 36 46 20 50 10 Z"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="4"
      />
    </Svg>
  );
}

// ── Goal: General Fitness / Zen (🧘) ─────────────────────────────────────────
export function GoalZenIcon({ color = '#fff', size = 32, fallback = '🧘' }: IconProps) {
  if (!Svg) return <FallbackEmoji emoji={fallback} size={size} />;
  return (
    <Svg fill="none" height={size} viewBox="0 0 100 100" width={size}>
      <Circle cx="50" cy="26" r="10" stroke={color} strokeWidth="4" />
      <Path d="M50 38 L50 58" stroke={color} strokeLinecap="round" strokeWidth="4" />
      <Path d="M50 44 C40 44 32 52 26 46" stroke={color} strokeLinecap="round" strokeWidth="4" />
      <Path d="M50 44 C60 44 68 52 74 46" stroke={color} strokeLinecap="round" strokeWidth="4" />
      <Path
        d="M50 58 C34 58 24 68 24 78 L76 78 C76 68 66 58 50 58 Z"
        stroke={color}
        strokeLinejoin="round"
        strokeWidth="4"
      />
      <Path d="M18 78 C24 70 30 70 34 78" stroke={color} strokeLinecap="round" strokeWidth="3" />
      <Path d="M82 78 C76 70 70 70 66 78" stroke={color} strokeLinecap="round" strokeWidth="3" />
    </Svg>
  );
}

// ── Location: Home (🏠) ──────────────────────────────────────────────────────
export function LocationHomeIcon({ color = '#fff', size = 32, fallback = '🏠' }: IconProps) {
  if (!Svg) return <FallbackEmoji emoji={fallback} size={size} />;
  return (
    <Svg fill="none" height={size} viewBox="0 0 100 100" width={size}>
      <Path
        d="M16 48 L50 18 L84 48"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="4"
      />
      <Path d="M26 40 L26 82 L74 82 L74 40" stroke={color} strokeLinejoin="round" strokeWidth="4" />
      <Rect height="24" stroke={color} strokeWidth="3.5" width="12" x="44" y="58" />
      <Rect height="10" stroke={color} strokeWidth="3" width="10" x="60" y="52" />
    </Svg>
  );
}

// ── Location: Gym (🏋️) ──────────────────────────────────────────────────────
export function LocationGymIcon({ color = '#fff', size = 32, fallback = '🏋️' }: IconProps) {
  if (!Svg) return <FallbackEmoji emoji={fallback} size={size} />;
  return (
    <Svg fill="none" height={size} viewBox="0 0 100 100" width={size}>
      <Line stroke={color} strokeLinecap="round" strokeWidth="4" x1="14" x2="86" y1="50" y2="50" />
      <Rect height="24" rx="2" stroke={color} strokeWidth="4" width="10" x="8" y="38" />
      <Rect height="24" rx="2" stroke={color} strokeWidth="4" width="10" x="82" y="38" />
      <Rect height="40" rx="2" stroke={color} strokeWidth="4" width="8" x="20" y="30" />
      <Rect height="40" rx="2" stroke={color} strokeWidth="4" width="8" x="72" y="30" />
    </Svg>
  );
}

// ── Location: Outdoor (🌍) ────────────────────────────────────────────────
export function LocationOutdoorIcon({ color = '#fff', size = 32, fallback = '🌍' }: IconProps) {
  if (!Svg) return <FallbackEmoji emoji={fallback} size={size} />;
  return (
    <Svg fill="none" height={size} viewBox="0 0 100 100" width={size}>
      <Circle cx="76" cy="24" r="9" stroke={color} strokeWidth="3.5" />
      <Path
        d="M10 82 L36 42 L52 64 L62 50 L90 82 Z"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="4"
      />
      <Path d="M44 62 L50 68" stroke={color} strokeLinecap="round" strokeWidth="3" />
    </Svg>
  );
}

// ── Bell Premium (🔔) ────────────────────────────────────────────────────────
export function BellPremiumIcon({ color = '#fff', size = 80, fallback = '🔔' }: IconProps) {
  if (!Svg) return <FallbackEmoji emoji={fallback} size={size} />;
  return (
    <Svg fill="none" height={size} viewBox="0 0 100 100" width={size}>
      <Circle cx="50" cy="50" opacity={0.25} r="46" stroke={color} strokeWidth="1.5" />
      <Circle cx="50" cy="50" opacity={0.4} r="36" stroke={color} strokeWidth="1.5" />
      <Path
        d="M50 16 C38 16 30 26 30 40 C30 54 26 60 22 66 L78 66 C74 60 70 54 70 40 C70 26 62 16 50 16 Z"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="4"
      />
      <Path
        d="M42 72 C42 78 46 82 50 82 C54 82 58 78 58 72"
        stroke={color}
        strokeLinecap="round"
        strokeWidth="4"
      />
      <Circle cx="50" cy="16" fill={color} r="4" />
      <Circle cx="76" cy="24" fill={color} opacity={0.8} r="2.5" />
      <Circle cx="20" cy="30" fill={color} opacity={0.6} r="2" />
    </Svg>
  );
}
