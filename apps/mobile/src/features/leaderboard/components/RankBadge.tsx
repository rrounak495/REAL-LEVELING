import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Path, Defs, LinearGradient, Stop } from 'react-native-svg';
import { RankEngine, type RankTier } from '@/features/progression/engines/RankEngine';
import { useTheme } from '@theme';

export interface RankBadgeProps {
  rank?: RankTier;
  level?: number;
  size?: 'sm' | 'md' | 'lg';
  layout?: 'horizontal' | 'vertical' | 'badge-only';
  showTitle?: boolean;
  tierTint?: string;
  darkSurface?: boolean;
}

export const RankBadge = React.memo(function RankBadge({
  rank: propRank,
  level,
  size = 'md',
  layout = 'horizontal',
  showTitle = true,
  tierTint,
  darkSurface = false,
}: RankBadgeProps) {
  const rank: RankTier =
    propRank ||
    (level !== undefined ? RankEngine.getRankByLevel(level) : RankEngine.getRankByLevel(1));

  const { isLight } = useTheme();
  const isSm = size === 'sm';
  const isLg = size === 'lg';

  // Symmetrical hexagonal metallic crest matching Reference Image 2 (approx 0.92:1 ratio)
  const badgeWidth = isSm ? 28 : isLg ? 48 : 38;
  const badgeHeight = isSm ? 30.5 : isLg ? 52.5 : 41.5;
  const fontSize = isSm ? 10.5 : isLg ? 17 : 14;
  const titleSize = isSm ? 10 : isLg ? 13 : 11.5;

  // Unique gradient IDs per rank & size to avoid SVG defs collision
  const uid = `${rank.code}_${size}`;
  const idMetalTopLeft = `crest_mtl_${uid}`;
  const idMetalLeft = `crest_ml_${uid}`;
  const idMetalBottomLeft = `crest_mbl_${uid}`;
  const idMetalTopRight = `crest_mtr_${uid}`;
  const idMetalRight = `crest_mr_${uid}`;
  const idMetalBottomRight = `crest_mbr_${uid}`;
  const idInnerBevelLeft = `crest_ibl_${uid}`;
  const idInnerBevelRight = `crest_ibr_${uid}`;
  const idPlateBg = `crest_pbg_${uid}`;
  const idCapLight = `crest_cl_${uid}`;
  const idCapShadow = `crest_cs_${uid}`;

  const activeTierTint = tierTint || rank.badgeBorder;

  const badgeSvg = (
    <View style={[styles.badgeContainer, { width: badgeWidth, height: badgeHeight }]}>
      <Svg
        height={badgeHeight}
        preserveAspectRatio="xMidYMid meet"
        viewBox="0 0 44 48"
        width={badgeWidth}
      >
        <Defs>
          {/* Metallic Silver/Steel Top-Left Highlight Gradient */}
          <LinearGradient id={idMetalTopLeft} x1="0%" x2="100%" y1="0%" y2="100%">
            <Stop offset="0%" stopColor="#FFFFFF" />
            <Stop offset="35%" stopColor="#E2E8F0" />
            <Stop offset="100%" stopColor="#94A3B8" />
          </LinearGradient>

          {/* Metallic Silver/Steel Left Edge Gradient */}
          <LinearGradient id={idMetalLeft} x1="0%" x2="100%" y1="0%" y2="0%">
            <Stop offset="0%" stopColor="#FFFFFF" />
            <Stop offset="30%" stopColor="#CBD5E1" />
            <Stop offset="100%" stopColor="#64748B" />
          </LinearGradient>

          {/* Metallic Bottom-Left Shadow Gradient */}
          <LinearGradient id={idMetalBottomLeft} x1="0%" x2="100%" y1="0%" y2="100%">
            <Stop offset="0%" stopColor="#CBD5E1" />
            <Stop offset="60%" stopColor="#64748B" />
            <Stop offset="100%" stopColor="#334155" />
          </LinearGradient>

          {/* Metallic Top-Right Gradient */}
          <LinearGradient id={idMetalTopRight} x1="0%" x2="100%" y1="0%" y2="100%">
            <Stop offset="0%" stopColor="#CBD5E1" />
            <Stop offset="60%" stopColor="#94A3B8" />
            <Stop offset="100%" stopColor="#475569" />
          </LinearGradient>

          {/* Metallic Right Edge Gradient */}
          <LinearGradient id={idMetalRight} x1="0%" x2="100%" y1="0%" y2="0%">
            <Stop offset="0%" stopColor="#64748B" />
            <Stop offset="70%" stopColor="#475569" />
            <Stop offset="100%" stopColor="#1E293B" />
          </LinearGradient>

          {/* Metallic Bottom-Right Deep Shadow Gradient */}
          <LinearGradient id={idMetalBottomRight} x1="0%" x2="100%" y1="0%" y2="100%">
            <Stop offset="0%" stopColor="#475569" />
            <Stop offset="60%" stopColor="#334155" />
            <Stop offset="100%" stopColor="#0F172A" />
          </LinearGradient>

          {/* Inner Sloping Bevel (Left & Right) */}
          <LinearGradient id={idInnerBevelLeft} x1="0%" x2="100%" y1="0%" y2="0%">
            <Stop offset="0%" stopColor="#64748B" />
            <Stop offset="100%" stopColor="#1E293B" />
          </LinearGradient>
          <LinearGradient id={idInnerBevelRight} x1="0%" x2="100%" y1="0%" y2="0%">
            <Stop offset="0%" stopColor="#1E293B" />
            <Stop offset="100%" stopColor="#475569" />
          </LinearGradient>

          {/* Dark Recessed Inner Hexagonal Face */}
          <LinearGradient id={idPlateBg} x1="50%" x2="50%" y1="0%" y2="100%">
            <Stop offset="0%" stopColor="#141926" />
            <Stop offset="45%" stopColor="#0D121D" />
            <Stop offset="55%" stopColor="#090D15" />
            <Stop offset="100%" stopColor="#05070B" />
          </LinearGradient>

          {/* 3D Arrowhead Cap Gradients */}
          <LinearGradient id={idCapLight} x1="0%" x2="100%" y1="0%" y2="100%">
            <Stop offset="0%" stopColor="#FFFFFF" />
            <Stop offset="60%" stopColor="#E2E8F0" />
            <Stop offset="100%" stopColor="#94A3B8" />
          </LinearGradient>
          <LinearGradient id={idCapShadow} x1="0%" x2="100%" y1="0%" y2="100%">
            <Stop offset="0%" stopColor="#94A3B8" />
            <Stop offset="50%" stopColor="#64748B" />
            <Stop offset="100%" stopColor="#334155" />
          </LinearGradient>
        </Defs>

        {/* 1. Outer Hexagon Base Silhouette */}
        <Path
          d="M 22 1.5 L 42 11 L 42 35 L 22 44.5 L 2 35 L 2 11 Z"
          fill="#0B0F19"
          stroke="#000000"
          strokeWidth={0.8}
        />

        {/* 2. Outer Beveled Frame Facets */}
        <Path d="M 2 11 L 22 1.5 L 22 4.5 L 4.5 12.5 Z" fill={`url(#${idMetalTopLeft})`} />
        <Path d="M 2 11 L 4.5 12.5 L 4.5 33.5 L 2 35 Z" fill={`url(#${idMetalLeft})`} />
        <Path d="M 2 35 L 4.5 33.5 L 22 41.5 L 22 44.5 Z" fill={`url(#${idMetalBottomLeft})`} />
        <Path d="M 22 1.5 L 42 11 L 39.5 12.5 L 22 4.5 Z" fill={`url(#${idMetalTopRight})`} />
        <Path d="M 42 11 L 42 35 L 39.5 33.5 L 39.5 12.5 Z" fill={`url(#${idMetalRight})`} />
        <Path d="M 42 35 L 22 44.5 L 22 41.5 L 39.5 33.5 Z" fill={`url(#${idMetalBottomRight})`} />

        {/* Optional Tier Rim Glow / Stroke */}
        {activeTierTint ? (
          <Path
            d="M 22 1.5 L 42 11 L 42 35 L 22 44.5 L 2 35 L 2 11 Z"
            fill="none"
            opacity={0.88}
            stroke={activeTierTint}
            strokeWidth={1.4}
          />
        ) : null}

        {/* 3. Inner Sloping Beveled Frame Facets */}
        <Path
          d="M 4.5 12.5 L 22 4.5 L 22 7.5 L 7 14 Z"
          fill={`url(#${idMetalTopLeft})`}
          opacity={0.75}
        />
        <Path d="M 4.5 12.5 L 7 14 L 7 32 L 4.5 33.5 Z" fill={`url(#${idInnerBevelLeft})`} />
        <Path d="M 4.5 33.5 L 7 32 L 22 38.5 L 22 41.5 Z" fill={`url(#${idInnerBevelLeft})`} />
        <Path
          d="M 22 4.5 L 39.5 12.5 L 37 14 L 22 7.5 Z"
          fill={`url(#${idMetalTopRight})`}
          opacity={0.75}
        />
        <Path d="M 39.5 12.5 L 39.5 33.5 L 37 32 L 37 14 Z" fill={`url(#${idInnerBevelRight})`} />
        <Path d="M 39.5 33.5 L 22 41.5 L 22 38.5 L 37 32 Z" fill={`url(#${idInnerBevelRight})`} />

        {/* 4. Central Ridge Highlights */}
        <Path
          d="M 22 4.5 L 4.5 12.5 L 4.5 33.5 L 22 41.5"
          fill="none"
          opacity={0.85}
          stroke="#FFFFFF"
          strokeWidth={0.6}
        />
        <Path
          d="M 22 4.5 L 39.5 12.5 L 39.5 33.5 L 22 41.5"
          fill="none"
          opacity={0.6}
          stroke="#94A3B8"
          strokeWidth={0.6}
        />

        {/* 5. Dark Recessed Inner Face */}
        <Path
          d="M 22 7.5 L 37 14 L 37 32 L 22 38.5 L 7 32 L 7 14 Z"
          fill={`url(#${idPlateBg})`}
          stroke="#05070B"
          strokeWidth={0.75}
        />

        {/* 6. Inner Rim Chamfer Lines */}
        <Path
          d="M 7 32 L 7 14 L 22 7.5 L 37 14"
          fill="none"
          stroke="rgba(255,255,255,0.2)"
          strokeWidth={0.6}
        />
        <Path
          d="M 37 14 L 37 32 L 22 38.5 L 7 32"
          fill="none"
          stroke="rgba(0,0,0,0.65)"
          strokeWidth={0.6}
        />

        {/* 7. Top 3D Arrowhead / Diamond Cap */}
        <Path
          d="M 22 1.5 L 17.5 5.5 L 22 9 Z"
          fill={`url(#${idCapLight})`}
          stroke="#FFFFFF"
          strokeWidth={0.3}
        />
        <Path
          d="M 22 1.5 L 22 9 L 26.5 5.5 Z"
          fill={`url(#${idCapShadow})`}
          stroke="#94A3B8"
          strokeWidth={0.3}
        />
        <Path d="M 22 1 L 20.5 3.5 L 22 4.5 L 23.5 3.5 Z" fill="#FFFFFF" opacity={0.9} />

        {/* 8. Bottom 3D Arrowhead / Diamond Cap */}
        <Path
          d="M 22 44.5 L 17.5 40.5 L 22 37 Z"
          fill={`url(#${idCapLight})`}
          stroke="#CBD5E1"
          strokeWidth={0.3}
        />
        <Path
          d="M 22 44.5 L 22 37 L 26.5 40.5 Z"
          fill={`url(#${idCapShadow})`}
          stroke="#64748B"
          strokeWidth={0.3}
        />
        <Path d="M 22 45 L 20.5 42.5 L 22 41.5 L 23.5 42.5 Z" fill="#CBD5E1" opacity={0.75} />
      </Svg>

      {/* Code Text in Center of Hexagonal Plate */}
      <View
        pointerEvents="none"
        style={[styles.codeOverlay, { transform: [{ translateY: -badgeHeight * 0.015 }] }]}
      >
        <Text allowFontScaling={false} style={[styles.codeText, { fontSize }]}>
          {rank.code}
        </Text>
      </View>
    </View>
  );

  const rankDisplayName = rank.name || RankEngine.formatRankTitle(rank.title);

  if (layout === 'badge-only' || !showTitle) {
    return badgeSvg;
  }

  if (layout === 'vertical') {
    return (
      <View style={styles.verticalContainer}>
        {badgeSvg}
        <View style={styles.textRow}>
          <Text
            numberOfLines={1}
            style={[
              styles.codeTextPrefix,
              { fontSize: titleSize },
              isLight && !darkSurface && { color: '#172033' },
              darkSurface && { color: '#FFFFFF' },
            ]}
          >
            {rank.code}{' '}
          </Text>
          <Text
            numberOfLines={1}
            style={[styles.titleText, { fontSize: titleSize, color: rank.color }]}
          >
            {rankDisplayName}
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.horizontalContainer}>
      {badgeSvg}
      <View style={styles.textRow}>
        <Text
          numberOfLines={1}
          style={[
            styles.codeTextHorizontal,
            { fontSize: titleSize },
            isLight && !darkSurface && { color: '#172033' },
            darkSurface && { color: '#FFFFFF' },
          ]}
        >
          {rank.code}{' '}
        </Text>
        <Text
          numberOfLines={1}
          style={[styles.titleTextHorizontal, { fontSize: titleSize, color: rank.color }]}
        >
          {rankDisplayName}
        </Text>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  badgeContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
  },
  codeOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  codeText: {
    color: '#FFFFFF',
    fontWeight: '900',
    letterSpacing: 0.5,
    includeFontPadding: false,
    textAlign: 'center',
    textAlignVertical: 'center',
    textShadowColor: 'rgba(0, 0, 0, 0.95)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  horizontalContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
  },
  verticalContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  textRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
  },
  codeTextPrefix: {
    color: '#FFFFFF',
    fontWeight: '800',
    marginTop: 2.5,
  },
  codeTextHorizontal: {
    color: '#FFFFFF',
    fontWeight: '800',
    marginLeft: 6,
  },
  titleText: {
    fontWeight: '800',
    marginTop: 2.5,
  },
  titleTextHorizontal: {
    fontWeight: '800',
    flexShrink: 0,
  },
});
