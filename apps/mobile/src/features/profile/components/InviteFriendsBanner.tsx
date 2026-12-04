import React from 'react';
import { StyleSheet, View, Text, Pressable, Image, Share, Platform } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Share2, ChevronRight } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { fontFamily } from '@theme';

const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.realleveling.app';
const INVITE_BANNER_ARTWORK = require('../../../../assets/images/invite_friends_banner.webp');

export function InviteFriendsBanner() {
  const handleInvitePress = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    try {
      await Share.share(
        {
          title: 'Join me on REAL LEVELING',
          message: `Build better habits and level up with me on REAL LEVELING! ${PLAY_STORE_URL}`,
          ...(Platform.OS === 'ios' ? { url: PLAY_STORE_URL } : {}),
        },
        {
          dialogTitle: 'Invite Friends to REAL LEVELING',
        },
      );
    } catch (error) {
      console.warn('[InviteFriendsBanner] Share dismissed or failed:', error);
    }
  };

  return (
    <View style={styles.cardOuter}>
      <LinearGradient
        colors={['#0A0D1E', '#090A17', '#130D2B']}
        end={{ x: 1, y: 1 }}
        start={{ x: 0, y: 0 }}
        style={styles.cardGradient}
      >
        {/* Soft cosmic blue-purple radial accents */}
        <View pointerEvents="none" style={styles.topLeftGlow} />
        <View pointerEvents="none" style={styles.bottomRightGlow} />

        {/* Right-side mountain climbers + glowing purple moon artwork */}
        <View pointerEvents="none" style={styles.artworkWrap}>
          <Image resizeMode="cover" source={INVITE_BANNER_ARTWORK} style={styles.artwork} />
        </View>

        {/* Smooth left-to-right navy vignette ensuring crisp text contrast */}
        <LinearGradient
          colors={['rgba(9, 10, 23, 0.92)', 'rgba(9, 10, 23, 0.4)', 'rgba(9, 10, 23, 0)']}
          end={{ x: 1, y: 0.5 }}
          locations={[0, 0.48, 0.78]}
          pointerEvents="none"
          start={{ x: 0, y: 0.5 }}
          style={StyleSheet.absoluteFill}
        />

        {/* Left text & CTA column */}
        <View style={styles.contentColumn}>
          <Text numberOfLines={1} style={styles.brandLabel}>
            REAL LEVELING
          </Text>

          <View style={styles.headingWrap}>
            <Text
              adjustsFontSizeToFit
              minimumFontScale={0.85}
              numberOfLines={1}
              style={styles.headingLine}
            >
              Invite Your Friends
            </Text>
            <Text
              adjustsFontSizeToFit
              minimumFontScale={0.85}
              numberOfLines={1}
              style={styles.headingLine}
            >
              Level <Text style={styles.headingAccent}>Up Together.</Text>
            </Text>
          </View>

          <Text style={styles.subtitle}>Better habits are easier together.</Text>

          <Pressable
            accessibilityLabel="Invite Friends"
            accessibilityRole="button"
            style={({ pressed }) => [styles.ctaPressable, pressed && styles.ctaPressed]}
            onPress={handleInvitePress}
          >
            <LinearGradient
              colors={['#3B82F6', '#7C3AED', '#A855F7', '#C026D3']}
              end={{ x: 1, y: 0.5 }}
              start={{ x: 0, y: 0.5 }}
              style={styles.ctaGradient}
            >
              <Share2 color="#FFFFFF" size={14} />
              <Text numberOfLines={1} style={styles.ctaText}>
                Invite Friends
              </Text>
              <ChevronRight color="#FFFFFF" size={14} />
            </LinearGradient>
          </Pressable>
        </View>
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  cardOuter: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.25)',
    overflow: 'hidden',
    backgroundColor: '#080917',
    shadowColor: '#7C3AED',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 14,
    elevation: 6,
  },
  cardGradient: {
    position: 'relative',
    minHeight: 176,
    paddingVertical: 18,
    paddingHorizontal: 18,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  topLeftGlow: {
    position: 'absolute',
    top: -40,
    left: -30,
    width: 190,
    height: 150,
    borderRadius: 95,
    backgroundColor: 'rgba(59, 130, 246, 0.08)',
  },
  bottomRightGlow: {
    position: 'absolute',
    bottom: -35,
    right: -25,
    width: 180,
    height: 150,
    borderRadius: 90,
    backgroundColor: 'rgba(139, 92, 246, 0.16)',
  },
  artworkWrap: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: '66%',
  },
  artwork: {
    width: '100%',
    height: '100%',
  },
  contentColumn: {
    zIndex: 2,
    maxWidth: '78%',
  },
  brandLabel: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 10.5,
    letterSpacing: 1.8,
    color: 'rgba(226, 232, 240, 0.88)',
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  headingWrap: {
    marginBottom: 6,
    transform: [{ skewX: '-6deg' }],
    paddingRight: 4,
  },
  headingLine: {
    fontFamily: fontFamily.inter.bold,
    fontStyle: 'italic',
    fontSize: 20,
    lineHeight: 24,
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  headingAccent: {
    color: '#C084FC',
    textShadowColor: 'rgba(168, 85, 247, 0.5)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 8,
  },
  subtitle: {
    fontFamily: fontFamily.inter.regular,
    fontStyle: 'italic',
    fontSize: 11.5,
    lineHeight: 16,
    color: 'rgba(226, 232, 240, 0.82)',
    transform: [{ skewX: '-4deg' }],
    marginBottom: 14,
  },
  ctaPressable: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    shadowColor: '#9333EA',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.45,
    shadowRadius: 8,
    elevation: 5,
  },
  ctaPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.97 }],
  },
  ctaGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    gap: 7,
  },
  ctaText: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 13,
    color: '#FFFFFF',
    letterSpacing: 0.2,
  },
});
