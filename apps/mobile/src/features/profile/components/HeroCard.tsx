/* eslint-disable react-hooks/immutability */
import React from 'react';
import {
  StyleSheet,
  View,
  Text,
  ImageBackground,
  Image,
  Pressable,
  ActivityIndicator,
  Alert,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { Pencil, BadgeCheck, ChevronRight } from 'lucide-react-native';
import Svg, { Path, Defs, LinearGradient, Stop, Circle, Polygon, Rect, G } from 'react-native-svg';
import { useTheme, fontFamily } from '@theme';
import { useProfileQueries } from '@/hooks/useProfileQueries';
import { useTranslation } from 'react-i18next';
import { AvatarAssets, useAvatarStore } from '@/store/avatar.store';
import { useProgressionStore } from '@/store/progression.store';
import { useDashboardStore } from '@/store/dashboard.store';
import { useAuthStore } from '@/store/auth.store';
import { useProfileIdentityStore } from '@/store/profileIdentity.store';
import { resolveDisplayUsername } from '@/features/profile/utils/profileIdentity';
import { getXpRequiredForNextLevel } from '@/store/progression.store';
import { AnimatedXPBar } from '@/components/ui/AnimatedXPBar';
import { RankEngine } from '@/features/progression/engines/RankEngine';
import { RankBadge } from '@/features/leaderboard/components/RankBadge';

// ── Profile Header Stats Box Icons (Pixel-matched to visual reference) ────────

const StreakFlameIcon = React.memo(({ size = 34 }: { size?: number }) => (
  <Text
    style={{
      fontSize: Math.round(size * 0.76),
      textAlign: 'center',
      includeFontPadding: false,
    }}
  >
    🔥
  </Text>
));

const TotalXpBoltIcon = React.memo(({ size = 36 }: { size?: number }) => (
  <Svg fill="none" height={size} viewBox="0 0 40 40" width={size}>
    {/* Crisp Flat Yellow Lightning Bolt */}
    <Polygon fill="#FFBD00" points="23,4 11,20.5 19.5,20.5 16.5,36 29,19.5 20,19.5" />
  </Svg>
));

const GoldCoinsIcon = React.memo(({ size = 36 }: { size?: number }) => (
  <Svg fill="none" height={size} viewBox="0 0 44 40" width={size * 1.08}>
    <Defs>
      <LinearGradient
        gradientUnits="userSpaceOnUse"
        id="coinGoldFace_hero"
        x1="10"
        x2="30"
        y1="8"
        y2="32"
      >
        <Stop offset="0%" stopColor="#FFF59D" />
        <Stop offset="30%" stopColor="#FFD54F" />
        <Stop offset="75%" stopColor="#FFB300" />
        <Stop offset="100%" stopColor="#FF8F00" />
      </LinearGradient>
      <LinearGradient
        gradientUnits="userSpaceOnUse"
        id="coinGoldRim_hero"
        x1="8"
        x2="32"
        y1="6"
        y2="34"
      >
        <Stop offset="0%" stopColor="#FFFDE7" />
        <Stop offset="35%" stopColor="#FFCA28" />
        <Stop offset="75%" stopColor="#FF9800" />
        <Stop offset="100%" stopColor="#E65100" />
      </LinearGradient>
    </Defs>
    {/* Single Round Gold Coin with Circular Rim */}
    <Circle cx="22" cy="20" fill="url(#coinGoldRim_hero)" r="14" />
    <Circle cx="22" cy="20" fill="url(#coinGoldFace_hero)" r="12" />
    <Circle cx="22" cy="20" fill="none" opacity={0.8} r="10.4" stroke="#FFE082" strokeWidth={0.8} />
    {/* Centered 3-point Royal Crown Symbol */}
    <Path d="M17 23.5L17.8 18L20.2 20.2L22 15.8L23.8 20.2L26.2 18L27 23.5H17Z" fill="#E65100" />
    <Rect fill="#BF360C" height={1.4} rx={0.6} width={10} x={17} y={23.5} />
    <Circle cx={17.8} cy={17.4} fill="#FFF9C4" r={0.8} />
    <Circle cx={22} cy={15.2} fill="#FFF9C4" r={0.9} />
    <Circle cx={26.2} cy={17.4} fill="#FFF9C4" r={0.8} />
    {/* Subtle Specular Reflection Accent */}
    <Path
      d="M14 15C15.8 11.2 19 9 22.5 9"
      opacity={0.8}
      stroke="#FFFFFF"
      strokeLinecap="round"
      strokeWidth={1.2}
    />
  </Svg>
));

const PurpleDiamondIcon = React.memo(({ size = 36 }: { size?: number }) => (
  <Svg fill="none" height={size} viewBox="0 0 44 40" width={size * 1.08}>
    <Defs>
      {/* Top Table Facet Gradient */}
      <LinearGradient
        gradientUnits="userSpaceOnUse"
        id="diaTableFacet_hero"
        x1="22"
        x2="22"
        y1="8"
        y2="15"
      >
        <Stop offset="0%" stopColor="#FFFFFF" />
        <Stop offset="40%" stopColor="#F5D0FE" />
        <Stop offset="100%" stopColor="#E879F9" />
      </LinearGradient>
      {/* Center Kite Facet Gradient */}
      <LinearGradient
        gradientUnits="userSpaceOnUse"
        id="diaCenterKite_hero"
        x1="22"
        x2="22"
        y1="15"
        y2="33"
      >
        <Stop offset="0%" stopColor="#F0ABFC" />
        <Stop offset="25%" stopColor="#D946EF" />
        <Stop offset="70%" stopColor="#A855F7" />
        <Stop offset="100%" stopColor="#7E22CE" />
      </LinearGradient>
      {/* Left Pavilion Gradient */}
      <LinearGradient
        gradientUnits="userSpaceOnUse"
        id="diaPavilionLeft_hero"
        x1="14"
        x2="22"
        y1="15"
        y2="33"
      >
        <Stop offset="0%" stopColor="#E879F9" />
        <Stop offset="60%" stopColor="#9333EA" />
        <Stop offset="100%" stopColor="#581C87" />
      </LinearGradient>
      {/* Right Pavilion Gradient */}
      <LinearGradient
        gradientUnits="userSpaceOnUse"
        id="diaPavilionRight_hero"
        x1="30"
        x2="22"
        y1="15"
        y2="33"
      >
        <Stop offset="0%" stopColor="#C084FC" />
        <Stop offset="60%" stopColor="#7E22CE" />
        <Stop offset="100%" stopColor="#3B0764" />
      </LinearGradient>
      {/* Shard Purple Gradient */}
      <LinearGradient id="shardPurple_hero" x1="0" x2="1" y1="0" y2="1">
        <Stop offset="0%" stopColor="#C084FC" />
        <Stop offset="100%" stopColor="#6B21A8" />
      </LinearGradient>
    </Defs>

    {/* Left Flanking Crystal Shard */}
    <G>
      <Polygon fill="#6B21A8" points="10,23 5,25 7,30 13,27" />
      <Polygon fill="url(#shardPurple_hero)" points="10,23 13,27 11,31 7,28" />
      <Polygon fill="#D8B4FE" opacity={0.85} points="7,20 10,23 6,28" />
    </G>

    {/* Right Flanking Crystal Shard */}
    <G>
      <Polygon fill="#581C87" points="34,23 39,25 37,30 31,27" />
      <Polygon fill="url(#shardPurple_hero)" points="34,23 31,27 33,31 37,28" />
      <Polygon fill="#A855F7" opacity={0.8} points="37,20 34,23 38,28" />
    </G>

    {/* Main Gemstone Body */}
    <Polygon fill="url(#diaTableFacet_hero)" points="17,12 27,12 30,16 14,16" />
    <Polygon fill="#F5D0FE" opacity={0.95} points="17,12 14,16 10,16 15,9" />
    <Polygon fill="#E879F9" opacity={0.8} points="27,12 30,16 34,16 29,9" />
    <Polygon fill="#FFFFFF" opacity={0.95} points="15,9 29,9 27,12 17,12" />

    {/* Center Front Kite Facet */}
    <Polygon fill="url(#diaCenterKite_hero)" points="22,16 27,21 22,34 17,21" />
    <Polygon fill="#F0ABFC" opacity={0.85} points="14,16 22,16 17,21 14,21" />
    <Polygon fill="url(#diaPavilionLeft_hero)" points="14,21 17,21 22,34" />
    <Polygon fill="#C084FC" opacity={0.8} points="30,16 22,16 27,21 30,21" />
    <Polygon fill="url(#diaPavilionRight_hero)" points="30,21 27,21 22,34" />

    <Polygon fill="#A855F7" points="10,16 14,16 14,21" />
    <Polygon fill="#581C87" points="34,16 30,16 30,21" />

    {/* Specular Sparkle Glints */}
    <Path
      d="M8 12.5L8.7 13.9L10.2 14.5L8.7 15.1L8 16.5L7.3 15.1L5.8 14.5L7.3 13.9L8 12.5Z"
      fill="#FFFFFF"
    />
    <Path
      d="M35 29.5L35.5 30.4L36.6 30.8L35.5 31.2L35 32.2L34.5 31.2L33.4 30.8L34.5 30.4L35 29.5Z"
      fill="#F5D0FE"
      opacity={0.9}
    />
    <Circle cx={22} cy={16.5} fill="#FFFFFF" opacity={0.9} r={0.8} />
  </Svg>
));

export function HeroCard({ onEditPress: _onEditPress }: { onEditPress?: () => void }) {
  const { colors, isLight } = useTheme();
  const { t } = useTranslation();
  const { profileData } = useProfileQueries();
  const isUploading = useAvatarStore((s) => s.isUploading);
  const uploadAvatar = useAvatarStore((s) => s.uploadAvatar);
  const authUser = useAuthStore((s) => s.user);
  const cachedIdentity = useProfileIdentityStore((s) => s.identity);
  const userId = authUser?.id;

  // SINGLE SOURCE OF TRUTH FOR PROGRESSION (Authoritative balances)
  const totalXp = useProgressionStore((s) => s.totalXp);
  const currentLevel = useProgressionStore((s) => s.currentLevel);
  const coins = useProgressionStore((s) => s.coins);
  const diamonds = useProgressionStore((s) => s.diamonds);
  const streakState = useDashboardStore((s) => s.streakState);

  const handlePickAvatar = async () => {
    if (isUploading) return;
    if (!userId) {
      Alert.alert('Authentication Required', 'Please log in to update your profile photo.');
      return;
    }

    try {
      const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permissionResult.granted) {
        Alert.alert(
          'Permission Required',
          'Please allow access to your photo library to select a profile picture.',
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
      });

      if (result.canceled || !result.assets || result.assets.length === 0) {
        return;
      }

      const selectedUri = result.assets?.[0]?.uri;
      if (!selectedUri) return;

      // Resize and compress before upload to eliminate memory spikes and keep payload under ~500KB
      const manipulated = await ImageManipulator.manipulateAsync(
        selectedUri,
        [{ resize: { width: 1024, height: 1024 } }],
        { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG },
      );

      const res = await uploadAvatar(userId, manipulated.uri);
      if (!res.success) {
        Alert.alert(
          'Upload Failed',
          res.error || 'Could not update profile picture. Please try again.',
        );
      }
    } catch (error: any) {
      Alert.alert('Error', error?.message || 'An error occurred while choosing photo.');
    }
  };

  const profile = profileData?.profile;
  const rank = profileData?.rank;

  const username = resolveDisplayUsername({
    profile,
    authUser,
    cached: cachedIdentity,
    defaultFallback: t('profile.role', 'Leveler'),
  });
  const role = t('profile.role', 'Leveler');

  const currentLevelMinXp = currentLevel > 1 ? getXpRequiredForNextLevel(currentLevel - 1) : 0;
  const nextLevelXp = getXpRequiredForNextLevel(currentLevel);
  const xpRequiredForLevel = Math.max(1, nextLevelXp - currentLevelMinXp);
  const xpIntoLevel = Math.max(0, totalXp - currentLevelMinXp);

  const streak =
    streakState?.current_streak ??
    streakState?.currentDailyStreak ??
    streakState?.activeStreak ??
    profileData?.stats?.currentStreak ??
    0;

  const userRankTier = RankEngine.getRankByLevel(currentLevel);
  const currentRankPercentile = rank?.percentile || 0;
  const formattedPercentile =
    typeof currentRankPercentile === 'number' && !Number.isInteger(currentRankPercentile)
      ? currentRankPercentile.toFixed(2)
      : currentRankPercentile;

  const avatarUrl = useAvatarStore((s) => s.avatarUrl);
  const [failedAvatarUrl, setFailedAvatarUrl] = React.useState<string | null>(null);
  const imageError = Boolean(avatarUrl && failedAvatarUrl === avatarUrl);

  const stageLevel = [100, 75, 50, 25, 10, 1].find((t) => currentLevel >= t) || 1;
  const validStage = [1, 10, 25, 50, 75, 100].includes(stageLevel) ? stageLevel : 1;
  const genderKey = profileData?.avatar?.baseModel === 'female' ? 'female' : 'male';
  const localFallbackSource = AvatarAssets[genderKey]?.[validStage as 1 | 10 | 25 | 50 | 75 | 100];
  const avatarSource = avatarUrl && !imageError ? { uri: avatarUrl } : localFallbackSource;

  return (
    <View
      style={[
        styles.cardContainer,
        {
          backgroundColor: isLight ? '#FFFFFF' : '#0B0B14',
          borderColor: isLight ? 'rgba(226, 232, 240, 0.9)' : 'rgba(255, 255, 255, 0.08)',
        },
      ]}
    >
      <ImageBackground
        imageStyle={[styles.backgroundImage, isLight && { opacity: 0.06 }]}
        resizeMode="cover"
        source={require('../../../../assets/images/hero_artwork.webp')}
        style={styles.background}
      >
        <View style={styles.overlay}>
          {/* Header Row: Avatar, User Info & Level */}
          <View style={styles.topRow}>
            {/* Avatar */}
            <Pressable
              accessibilityLabel="Change profile photo"
              accessibilityRole="button"
              disabled={isUploading}
              style={styles.avatarContainer}
              onPress={handlePickAvatar}
            >
              <View
                style={[styles.avatarBorder, { backgroundColor: isLight ? '#FFFFFF' : '#141428' }]}
              >
                <Image
                  resizeMode="cover"
                  source={avatarSource}
                  style={styles.avatarImage}
                  onError={() => {
                    if (avatarUrl) setFailedAvatarUrl(avatarUrl);
                  }}
                />
                {isUploading && (
                  <View style={styles.loadingOverlay}>
                    <ActivityIndicator color="#A855F7" size="small" />
                  </View>
                )}
              </View>
              <Pressable
                accessibilityLabel="Edit profile photo"
                accessibilityRole="button"
                disabled={isUploading}
                style={[
                  styles.editButton,
                  isLight && { backgroundColor: '#7138D4', borderColor: '#FFFFFF' },
                ]}
                onPress={handlePickAvatar}
              >
                {isUploading ? (
                  <ActivityIndicator color="#FFFFFF" size={10} />
                ) : (
                  <Pencil color="#FFFFFF" size={12} />
                )}
              </Pressable>
            </Pressable>

            {/* User Info */}
            <View style={styles.userInfo}>
              <View style={styles.nameRow}>
                <Text
                  adjustsFontSizeToFit
                  numberOfLines={1}
                  style={[styles.username, { color: colors.text.primary }]}
                >
                  {username}
                </Text>
                <BadgeCheck color="#FFFFFF" fill="#A855F7" size={20} style={{ marginLeft: 6 }} />
              </View>
              <Text style={styles.levelText}>
                <Text style={{ color: colors.text.secondary }}>{t('profile.level', 'Level')} </Text>
                <Text style={{ color: isLight ? '#7138D4' : '#A855F7' }}>{currentLevel} </Text>
                <Text style={{ color: colors.text.secondary }}>• {role}</Text>
              </Text>

              {/* XP Progress Bar Row */}
              <View style={styles.xpRow}>
                <View style={styles.xpBarWrapper}>
                  <AnimatedXPBar
                    currentXP={xpIntoLevel}
                    height={6}
                    requiredXP={xpRequiredForLevel}
                  />
                </View>
                <Text style={[styles.xpText, { color: isLight ? '#536174' : colors.text.muted }]}>
                  {xpIntoLevel.toLocaleString()} / {xpRequiredForLevel.toLocaleString()}{' '}
                  {t('profile.xp', 'XP')}
                </Text>
              </View>
            </View>
          </View>

          {/* Statistics Row / Profile Header Stats Box */}
          <View
            style={[
              styles.statsRow,
              {
                backgroundColor: isLight ? '#F6F7FB' : 'rgba(14, 15, 27, 0.88)',
                borderColor: isLight ? '#E2E6EF' : 'rgba(255, 255, 255, 0.09)',
              },
            ]}
          >
            {/* 1. Streak */}
            <View
              accessibilityLabel={`Streak: ${streak} days`}
              accessibilityRole="text"
              accessible={true}
              style={styles.statItem}
            >
              <View style={styles.statIconWrap}>
                <StreakFlameIcon size={34} />
              </View>
              <Text
                adjustsFontSizeToFit
                minimumFontScale={0.75}
                numberOfLines={1}
                style={[styles.statValue, { color: isLight ? colors.text.primary : '#FFFFFF' }]}
              >
                {streak}
              </Text>
              <Text
                adjustsFontSizeToFit
                minimumFontScale={0.8}
                numberOfLines={1}
                style={[styles.statLabel, { color: isLight ? '#536174' : '#94A0C2' }]}
              >
                {t('profile.streak', 'Streak')}
              </Text>
            </View>

            <View style={[styles.statDivider, isLight && { backgroundColor: '#E2E6EF' }]} />

            {/* 2. Total XP */}
            <View
              accessibilityLabel={`Total XP: ${totalXp.toLocaleString()}`}
              accessibilityRole="text"
              accessible={true}
              style={styles.statItem}
            >
              <View style={styles.statIconWrap}>
                <TotalXpBoltIcon size={34} />
              </View>
              <Text
                adjustsFontSizeToFit
                minimumFontScale={0.75}
                numberOfLines={1}
                style={[styles.statValue, { color: isLight ? colors.text.primary : '#FFFFFF' }]}
              >
                {totalXp.toLocaleString()}
              </Text>
              <Text
                adjustsFontSizeToFit
                minimumFontScale={0.8}
                numberOfLines={1}
                style={[styles.statLabel, { color: isLight ? '#536174' : '#94A0C2' }]}
              >
                {t('profile.totalXp', 'Total XP')}
              </Text>
            </View>

            <View style={[styles.statDivider, isLight && { backgroundColor: '#E2E6EF' }]} />

            {/* 3. Coins */}
            <View
              accessibilityLabel={`Coins: ${coins.toLocaleString()}`}
              accessibilityRole="text"
              accessible={true}
              style={styles.statItem}
            >
              <View style={styles.statIconWrap}>
                <GoldCoinsIcon size={34} />
              </View>
              <Text
                adjustsFontSizeToFit
                minimumFontScale={0.75}
                numberOfLines={1}
                style={[styles.statValue, { color: isLight ? colors.text.primary : '#FFFFFF' }]}
              >
                {coins.toLocaleString()}
              </Text>
              <Text
                adjustsFontSizeToFit
                minimumFontScale={0.8}
                numberOfLines={1}
                style={[styles.statLabel, { color: isLight ? '#536174' : '#94A0C2' }]}
              >
                {t('profile.coins', 'Coins')}
              </Text>
            </View>

            <View style={[styles.statDivider, isLight && { backgroundColor: '#E2E6EF' }]} />

            {/* 4. Diamonds */}
            <View
              accessibilityLabel={`Diamonds: ${(diamonds ?? 0).toLocaleString()}`}
              accessibilityRole="text"
              accessible={true}
              style={styles.statItem}
            >
              <View style={styles.statIconWrap}>
                <PurpleDiamondIcon size={34} />
              </View>
              <Text
                adjustsFontSizeToFit
                minimumFontScale={0.75}
                numberOfLines={1}
                style={[styles.statValue, { color: isLight ? colors.text.primary : '#FFFFFF' }]}
              >
                {(diamonds ?? 0).toLocaleString()}
              </Text>
              <Text
                adjustsFontSizeToFit
                minimumFontScale={0.8}
                numberOfLines={1}
                style={[styles.statLabel, { color: isLight ? '#536174' : '#94A0C2' }]}
              >
                {t('profile.diamonds', 'Diamonds')}
              </Text>
            </View>
          </View>

          {/* Rank Card */}
          <View
            accessibilityLabel={`Current Rank: ${userRankTier.code} ${userRankTier.name}, Top ${formattedPercentile}%`}
            accessibilityRole="text"
            accessible={true}
            style={[
              styles.rankCard,
              {
                backgroundColor: isLight ? '#F6F7FB' : 'rgba(255, 255, 255, 0.03)',
                borderColor: isLight ? '#E2E6EF' : 'rgba(255, 255, 255, 0.06)',
              },
            ]}
          >
            {/* Left: Rank Badge */}
            <View style={styles.rankBadgeWrapper}>
              <RankBadge
                layout="badge-only"
                rank={userRankTier}
                size="sm"
                tierTint={userRankTier.badgeBorder}
              />
            </View>

            {/* Center: Stacked Rank Labels */}
            <View style={styles.rankCenterCol}>
              <Text
                adjustsFontSizeToFit
                minimumFontScale={0.85}
                numberOfLines={1}
                style={[styles.rankLabel, { color: isLight ? '#536174' : colors.text.muted }]}
              >
                {t('profile.currentRank', 'CURRENT RANK')}
              </Text>
              <Text
                adjustsFontSizeToFit
                minimumFontScale={0.8}
                numberOfLines={1}
                style={styles.rankValue}
              >
                <Text
                  style={{ color: isLight ? colors.text.primary : '#FFFFFF', fontWeight: '800' }}
                >
                  {userRankTier.code}{' '}
                </Text>
                <Text style={{ color: userRankTier.color }}>{userRankTier.name}</Text>
              </Text>
            </View>

            {/* Right: Percentile & Chevron */}
            <View style={styles.rankRight}>
              <Text
                numberOfLines={1}
                style={[styles.rankPercent, { color: isLight ? '#7138D4' : '#A855F7' }]}
              >
                Top {formattedPercentile}%
              </Text>
              <ChevronRight color={isLight ? '#7138D4' : '#A855F7'} size={15} />
            </View>
          </View>
        </View>
      </ImageBackground>
    </View>
  );
}

const styles = StyleSheet.create({
  cardContainer: {
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    marginBottom: 16,
  },
  background: {
    width: '100%',
  },
  backgroundImage: {
    opacity: 0.35,
  },
  overlay: {
    padding: 16,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
    marginTop: 4,
  },
  avatarContainer: {
    position: 'relative',
    marginRight: 16,
    flexShrink: 0,
  },
  avatarBorder: {
    width: 90,
    height: 90,
    borderRadius: 45,
    borderWidth: 2,
    borderColor: '#9333EA',
    padding: 2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
    borderRadius: 42,
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  editButton: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#8B3CF7',
    borderWidth: 2,
    borderColor: '#03030A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  userInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  username: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 22,
    letterSpacing: 1,
    flexShrink: 1,
  },
  levelText: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 13,
    marginBottom: 10,
  },
  xpRow: {
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    width: '100%',
  },
  xpBarWrapper: {
    width: '100%',
    marginBottom: 6,
  },
  xpText: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 10,
    alignSelf: 'flex-end',
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 20,
    paddingVertical: 16,
    paddingHorizontal: 4,
    borderWidth: 1,
    marginBottom: 16,
  },
  statItem: {
    flexDirection: 'column',
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    minWidth: 0,
    paddingHorizontal: 2,
  },
  statIconWrap: {
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 7,
  },
  statValue: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 20,
    lineHeight: 24,
    marginBottom: 3,
    textAlign: 'center',
  },
  statLabel: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 12,
    lineHeight: 14,
    textAlign: 'center',
  },
  statDivider: {
    width: 1,
    height: 38,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  rankCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderWidth: 1,
  },
  rankBadgeWrapper: {
    marginRight: 8,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  rankCenterCol: {
    flex: 1,
    minWidth: 0,
    marginRight: 6,
    justifyContent: 'center',
  },
  rankLabel: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 9.5,
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  rankValue: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 17,
    letterSpacing: 0.5,
  },
  rankRight: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    justifyContent: 'flex-end',
  },
  rankPercent: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 12.5,
    color: '#A855F7',
    marginRight: 2,
  },
});
