import React from 'react';
import { StyleSheet, View, Text, useWindowDimensions } from 'react-native';
import Svg, {
  Defs,
  LinearGradient as SvgLinearGradient,
  RadialGradient as SvgRadialGradient,
  Stop,
  Path,
  G,
  Circle,
  Rect,
  Polygon,
} from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, fontFamily, radius } from '@/theme';

interface LockedFeedCardProps {
  currentLevel: number;
}

export function LockedFeedCard({ currentLevel }: LockedFeedCardProps) {
  const { width: windowWidth } = useWindowDimensions();
  // Bound SVG width within card constraints
  const svgWidth = Math.min(windowWidth - 72, 320);
  const svgHeight = Math.round(svgWidth * 0.72);

  const clampedLevel = Math.max(1, Math.min(50, currentLevel));
  const progressRatio = clampedLevel / 50;

  return (
    <View style={styles.cardContainer}>
      {/* ── Glowing Padlock Artwork ── */}
      <View style={[styles.svgWrapper, { width: svgWidth, height: svgHeight }]}>
        <Svg height={svgHeight} viewBox="0 0 280 200" width={svgWidth}>
          <Defs>
            {/* Ambient Radial Glow */}
            <SvgRadialGradient cx="50%" cy="50%" id="padlockAmbientGlow" r="50%">
              <Stop offset="0%" stopColor="#A855F7" stopOpacity="0.65" />
              <Stop offset="45%" stopColor="#7C3AED" stopOpacity="0.3" />
              <Stop offset="80%" stopColor="#4C1D95" stopOpacity="0.08" />
              <Stop offset="100%" stopColor="#1E1035" stopOpacity="0" />
            </SvgRadialGradient>

            {/* Core Lock Glow */}
            <SvgRadialGradient cx="50%" cy="55%" id="coreLockGlow" r="40%">
              <Stop offset="0%" stopColor="#E879F9" stopOpacity="0.85" />
              <Stop offset="40%" stopColor="#A855F7" stopOpacity="0.5" />
              <Stop offset="100%" stopColor="#581C87" stopOpacity="0" />
            </SvgRadialGradient>

            {/* Shackle Gradient */}
            <SvgLinearGradient id="shackleGrad" x1="0%" x2="100%" y1="0%" y2="100%">
              <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
              <Stop offset="25%" stopColor="#E9D5FF" stopOpacity="1" />
              <Stop offset="65%" stopColor="#A855F7" stopOpacity="1" />
              <Stop offset="100%" stopColor="#4C1D95" stopOpacity="1" />
            </SvgLinearGradient>

            {/* Padlock Body Metallic Gradient */}
            <SvgLinearGradient id="lockBodyGrad" x1="0%" x2="0%" y1="0%" y2="100%">
              <Stop offset="0%" stopColor="#2E1065" stopOpacity="1" />
              <Stop offset="45%" stopColor="#1E1035" stopOpacity="1" />
              <Stop offset="100%" stopColor="#0B0517" stopOpacity="1" />
            </SvgLinearGradient>

            {/* Lock Border Gradient */}
            <SvgLinearGradient id="lockBorderGrad" x1="0%" x2="100%" y1="0%" y2="100%">
              <Stop offset="0%" stopColor="#E9D5FF" stopOpacity="1" />
              <Stop offset="30%" stopColor="#C084FC" stopOpacity="0.9" />
              <Stop offset="70%" stopColor="#8B5CF6" stopOpacity="0.85" />
              <Stop offset="100%" stopColor="#6D28D9" stopOpacity="1" />
            </SvgLinearGradient>

            {/* Keyhole Glow */}
            <SvgRadialGradient cx="50%" cy="40%" id="keyholeGlow" r="60%">
              <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
              <Stop offset="25%" stopColor="#F472B6" stopOpacity="1" />
              <Stop offset="65%" stopColor="#D946EF" stopOpacity="1" />
              <Stop offset="100%" stopColor="#7E22CE" stopOpacity="1" />
            </SvgRadialGradient>

            {/* Floating Crystals */}
            <SvgLinearGradient id="crystalGrad1" x1="0%" x2="100%" y1="0%" y2="100%">
              <Stop offset="0%" stopColor="#C084FC" stopOpacity="0.9" />
              <Stop offset="50%" stopColor="#7E22CE" stopOpacity="0.8" />
              <Stop offset="100%" stopColor="#1E1035" stopOpacity="0.95" />
            </SvgLinearGradient>
            <SvgLinearGradient id="crystalGrad2" x1="100%" x2="0%" y1="0%" y2="100%">
              <Stop offset="0%" stopColor="#E9D5FF" stopOpacity="0.95" />
              <Stop offset="40%" stopColor="#A855F7" stopOpacity="0.85" />
              <Stop offset="100%" stopColor="#3B0764" stopOpacity="0.9" />
            </SvgLinearGradient>

            {/* Rock Base Gradient */}
            <SvgLinearGradient id="rockGrad" x1="0%" x2="0%" y1="0%" y2="100%">
              <Stop offset="0%" stopColor="#4C1D95" stopOpacity="0.75" />
              <Stop offset="40%" stopColor="#2E1065" stopOpacity="0.9" />
              <Stop offset="100%" stopColor="#0B0517" stopOpacity="1" />
            </SvgLinearGradient>

            {/* Sparkle Gradient */}
            <SvgLinearGradient id="sparkleGrad" x1="0%" x2="100%" y1="0%" y2="100%">
              <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
              <Stop offset="50%" stopColor="#E9D5FF" stopOpacity="0.9" />
              <Stop offset="100%" stopColor="#C084FC" stopOpacity="0.6" />
            </SvgLinearGradient>
          </Defs>

          {/* 1. Large Ambient Radial Glow */}
          <Circle cx="140" cy="98" fill="url(#padlockAmbientGlow)" r="96" />

          {/* 2. Mystical Rune Circles & Compass Points */}
          <Circle
            cx="140"
            cy="98"
            opacity={0.35}
            r="76"
            stroke="#A855F7"
            strokeDasharray="4, 4"
            strokeWidth="1"
          />
          <Circle cx="140" cy="98" opacity={0.45} r="64" stroke="#C084FC" strokeWidth="1.2" />

          {/* 4 Compass Diamond Pointers */}
          <Polygon fill="#E9D5FF" opacity={0.8} points="140,16 143,24 140,32 137,24" />
          <Polygon fill="#E9D5FF" opacity={0.8} points="140,164 143,172 140,180 137,172" />
          <Polygon fill="#E9D5FF" opacity={0.8} points="58,98 66,95 74,98 66,101" />
          <Polygon fill="#E9D5FF" opacity={0.8} points="206,98 214,95 222,98 214,101" />

          {/* Diagonal Corner Accents */}
          <Polygon fill="#C084FC" opacity={0.5} points="82,40 86,44 82,48 78,44" />
          <Polygon fill="#C084FC" opacity={0.5} points="198,40 202,44 198,48 194,44" />

          {/* 3. Broken Rock & Crystal Foundation */}
          <Polygon fill="url(#rockGrad)" points="46,176 78,144 106,154 94,180" />
          <Polygon fill="url(#rockGrad)" points="174,154 202,138 234,176 186,182" />
          <Polygon fill="url(#rockGrad)" points="82,178 140,158 198,178 140,186" />

          {/* Rock Edge Neon Highlights */}
          <Path
            d="M78,144 L106,154 L140,158 L174,154 L202,138"
            opacity={0.65}
            stroke="#C084FC"
            strokeWidth="1.2"
          />

          {/* Floating Crystal Shards */}
          <Polygon
            fill="url(#crystalGrad2)"
            points="50,118 64,104 70,126 56,138"
            stroke="#C084FC"
            strokeWidth="0.8"
          />
          <Polygon fill="url(#crystalGrad1)" opacity={0.85} points="34,136 44,124 50,142 40,152" />
          <Polygon
            fill="url(#crystalGrad2)"
            points="210,108 226,118 218,138 202,126"
            stroke="#C084FC"
            strokeWidth="0.8"
          />
          <Polygon
            fill="url(#crystalGrad1)"
            opacity={0.85}
            points="230,132 242,120 248,140 236,150"
          />

          {/* 4. Padlock Core Glow */}
          <Circle cx="140" cy="110" fill="url(#coreLockGlow)" r="52" />

          {/* 5. Padlock Shackle */}
          {/* Shackle Neon Outer Halo */}
          <Path
            d="M 112 98 L 112 66 C 112 47, 168 47, 168 66 L 168 98"
            fill="none"
            opacity={0.35}
            stroke="#C084FC"
            strokeLinecap="round"
            strokeWidth="18"
          />
          {/* Shackle Main Metallic Arch */}
          <Path
            d="M 112 98 L 112 66 C 112 47, 168 47, 168 66 L 168 98"
            fill="none"
            stroke="url(#shackleGrad)"
            strokeLinecap="round"
            strokeWidth="14"
          />
          {/* Shackle Inner Specular Highlight */}
          <Path
            d="M 112 98 L 112 66 C 112 50, 168 50, 168 66 L 168 98"
            fill="none"
            opacity={0.75}
            stroke="#FFFFFF"
            strokeLinecap="round"
            strokeWidth="2.5"
          />

          {/* 6. Padlock Body */}
          {/* Outer Glow Outline */}
          <Rect fill="#A855F7" height="80" opacity={0.3} rx="14" width="94" x="93" y="89" />
          {/* Main Chamfered Body */}
          <Rect
            fill="url(#lockBodyGrad)"
            height="76"
            rx="12"
            stroke="url(#lockBorderGrad)"
            strokeWidth="2"
            width="90"
            x="95"
            y="91"
          />
          {/* Inner Inset Border */}
          <Rect
            fill="none"
            height="64"
            opacity={0.55}
            rx="8"
            stroke="#C084FC"
            strokeWidth="1"
            width="78"
            x="101"
            y="97"
          />

          {/* 4 Corner Rivet Studs */}
          <Circle cx="106" cy="102" fill="#FAF5FF" opacity={0.85} r="2.5" />
          <Circle cx="174" cy="102" fill="#FAF5FF" opacity={0.85} r="2.5" />
          <Circle cx="106" cy="156" fill="#FAF5FF" opacity={0.85} r="2.5" />
          <Circle cx="174" cy="156" fill="#FAF5FF" opacity={0.85} r="2.5" />

          {/* 7. Center Keyhole */}
          {/* Ambient Magenta Aura */}
          <Circle cx="140" cy="123" fill="#D946EF" opacity={0.45} r="15" />
          {/* Keyhole Circle Top */}
          <Circle cx="140" cy="120" fill="url(#keyholeGlow)" r="6.5" />
          {/* Keyhole Tapered Stem Bottom */}
          <Path d="M 137 122 L 143 122 L 145.5 137 L 134.5 137 Z" fill="url(#keyholeGlow)" />
          {/* Bright White Keyhole Rim */}
          <Path
            d="M 137 122 A 6.5 6.5 0 1 1 143 122 L 145.5 137 L 134.5 137 Z"
            fill="none"
            opacity={0.8}
            stroke="#FFFFFF"
            strokeWidth="0.8"
          />

          {/* 8. Floating Sparkles */}
          <G transform="translate(86, 44)">
            <Path
              d="M0,-6 Q0.8,-0.8 6,0 Q0.8,0.8 0,6 Q-0.8,0.8 -6,0 Q-0.8,-0.8 0,-6 Z"
              fill="url(#sparkleGrad)"
            />
            <Circle cx="0" cy="0" fill="#FFFFFF" r="1.2" />
          </G>
          <G transform="translate(196, 46)">
            <Path
              d="M0,-7 Q0.9,-0.9 7,0 Q0.9,0.9 0,7 Q-0.9,0.9 -7,0 Q-0.9,-0.9 0,-7 Z"
              fill="url(#sparkleGrad)"
            />
            <Circle cx="0" cy="0" fill="#FFFFFF" r="1.4" />
          </G>
          <G transform="translate(74, 92)">
            <Path
              d="M0,-4 Q0.6,-0.6 4,0 Q0.6,0.6 0,4 Q-0.6,0.6 -4,0 Q-0.6,-0.6 0,-4 Z"
              fill="url(#sparkleGrad)"
              opacity={0.8}
            />
          </G>
          <G transform="translate(206, 96)">
            <Path
              d="M0,-4 Q0.6,-0.6 4,0 Q0.6,0.6 0,4 Q-0.6,0.6 -4,0 Q-0.6,-0.6 0,-4 Z"
              fill="url(#sparkleGrad)"
              opacity={0.8}
            />
          </G>
        </Svg>
      </View>

      {/* ── Title Text ── */}
      <Text style={styles.title}>
        LEVELER FEED <Text style={styles.titleLocked}>LOCKED</Text>
      </Text>

      {/* ── Subtitles ── */}
      <Text style={styles.subtitlePrimary}>Reach Level 50 to unlock the Leveler Feed.</Text>
      <Text style={styles.subtitleSecondary}>
        Your leveling activity will appear here{'\n'}once you reach Level 50.
      </Text>

      {/* ── Section Divider: UNLOCKS AT LEVEL 50 ── */}
      <View style={styles.dividerRow}>
        <LinearGradient
          colors={['transparent', 'rgba(168, 85, 247, 0.45)']}
          end={{ x: 1, y: 0.5 }}
          start={{ x: 0, y: 0.5 }}
          style={styles.dividerLine}
        />
        <Text style={styles.dividerText}>UNLOCKS AT LEVEL 50</Text>
        <LinearGradient
          colors={['rgba(168, 85, 247, 0.45)', 'transparent']}
          end={{ x: 1, y: 0.5 }}
          start={{ x: 0, y: 0.5 }}
          style={styles.dividerLine}
        />
      </View>

      {/* ── Progress Track Visual ── */}
      <View style={styles.trackContainer}>
        {/* Connecting Line Track Background */}
        <View style={styles.trackLineBackground} />

        {/* Dynamic Progress Fill based on currentLevel */}
        <View style={[styles.trackLineFill, { width: `${progressRatio * 100}%` }]} />

        {/* Milestone Nodes (Lv 10, 20, 30, 40) */}
        <View style={styles.nodesContainer}>
          {[10, 20, 30, 40].map((lvl) => {
            const isReached = currentLevel >= lvl;
            return <View key={lvl} style={[styles.nodeDot, isReached && styles.nodeDotReached]} />;
          })}
        </View>

        {/* Level 50 Winged Badge at the Far Right */}
        <View style={styles.badgeWrapper}>
          {/* Left Wing Accent */}
          <View style={styles.wingLeft} />

          <LinearGradient colors={['#8B5CF6', '#6D28D9', '#4C1D95']} style={styles.badgeCircle}>
            <Text style={styles.badgeText}>50</Text>
          </LinearGradient>

          {/* Right Wing Accent */}
          <View style={styles.wingRight} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cardContainer: {
    backgroundColor: '#0C0818',
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderColor: 'rgba(147, 51, 234, 0.45)',
    paddingVertical: 28,
    paddingHorizontal: 18,
    alignItems: 'center',
    marginTop: 4,
    marginBottom: 20,
    shadowColor: '#8B5CF6',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 18,
    elevation: 8,
  },
  svgWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  title: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 24,
    color: '#FFFFFF',
    letterSpacing: 2,
    textAlign: 'center',
    marginBottom: 6,
  },
  titleLocked: {
    color: '#A855F7',
    fontFamily: fontFamily.rajdhani.bold,
  },
  subtitlePrimary: {
    fontFamily: fontFamily.exo2.bold,
    fontSize: 14.5,
    color: '#F1F5F9',
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitleSecondary: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 13,
    color: '#94A3B8',
    lineHeight: 19,
    textAlign: 'center',
    marginBottom: 22,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    paddingHorizontal: 8,
    marginBottom: 16,
  },
  dividerLine: {
    flex: 1,
    height: 1,
  },
  dividerText: {
    fontFamily: fontFamily.mono.semiBold,
    fontSize: 10.5,
    color: '#C084FC',
    letterSpacing: 2,
    marginHorizontal: 12,
  },
  trackContainer: {
    width: '100%',
    height: 48,
    backgroundColor: 'rgba(20, 14, 38, 0.65)',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.3)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    position: 'relative',
    overflow: 'hidden',
  },
  trackLineBackground: {
    position: 'absolute',
    left: 20,
    right: 48,
    height: 2,
    backgroundColor: 'rgba(139, 92, 246, 0.25)',
  },
  trackLineFill: {
    position: 'absolute',
    left: 20,
    height: 2,
    backgroundColor: colors.purple[400],
    maxWidth: '78%',
  },
  nodesContainer: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingRight: 24,
    zIndex: 2,
  },
  nodeDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    borderWidth: 1.8,
    borderColor: 'rgba(168, 85, 247, 0.5)',
    backgroundColor: '#0C0818',
  },
  nodeDotReached: {
    borderColor: '#C084FC',
    backgroundColor: '#A855F7',
    shadowColor: '#C084FC',
    shadowRadius: 4,
    shadowOpacity: 0.8,
    elevation: 3,
  },
  badgeWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 3,
  },
  wingLeft: {
    width: 0,
    height: 0,
    borderTopWidth: 5,
    borderBottomWidth: 5,
    borderRightWidth: 6,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
    borderRightColor: '#A855F7',
    marginRight: -2,
    opacity: 0.85,
  },
  wingRight: {
    width: 0,
    height: 0,
    borderTopWidth: 5,
    borderBottomWidth: 5,
    borderLeftWidth: 6,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
    borderLeftColor: '#A855F7',
    marginLeft: -2,
    opacity: 0.85,
  },
  badgeCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1.8,
    borderColor: '#E9D5FF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#A855F7',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.85,
    shadowRadius: 10,
    elevation: 6,
  },
  badgeText: {
    fontFamily: fontFamily.exo2.bold,
    fontSize: 13,
    color: '#FFFFFF',
  },
});
