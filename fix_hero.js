const fs = require('fs');

const heroCardCode = /* eslint-disable react-hooks/immutability */
import React from 'react';
import { StyleSheet, View, Text, ImageBackground, Image, Pressable } from 'react-native';
import { Pencil, Flame, Zap, Trophy, Diamond, BadgeCheck, ChevronRight } from 'lucide-react-native';
import { fontFamily } from '@theme';
import { useProfileQueries } from '@/hooks/useProfileQueries';
import { useAvatarStore } from '@/store/avatar.store';
import { getXpRequiredForNextLevel } from '@/store/progression.store';
import { AnimatedXPBar } from '@/features/progression/components/AnimatedXPBar';

export function HeroCard({ onEditPress }: { onEditPress?: () => void }) {
  const { profileData } = useProfileQueries();
  const { getAvatarImage } = useAvatarStore();

  const profile = profileData?.profile;
  const progression = profileData?.progression;
  const stats = profileData?.stats;
  const rank = profileData?.rank;

  // Derive display values
  const username = profile?.username || 'Hunter';
  const role = profile?.role || 'Hunter';
  const currentLevel = progression?.currentLevel || 1;
  const totalXp = progression?.totalXp || 0;
  
  // Calculate XP progress
  const currentLevelMinXp = currentLevel > 1 ? getXpRequiredForNextLevel(currentLevel - 1) : 0;
  const nextLevelXp = getXpRequiredForNextLevel(currentLevel);
  const xpRequiredForLevel = Math.max(1, nextLevelXp - currentLevelMinXp);
  const xpIntoLevel = Math.max(0, totalXp - currentLevelMinXp);

  const streak = stats?.currentStreak || 0;
  const coins = progression?.coins || 0;
  const gems = progression?.gems || 0;

  const currentRankTier = rank?.tier || 'UNRANKED';
  const currentRankPercentile = rank?.percentile || 0;

  return (
    <View style={styles.cardContainer}>
      <ImageBackground
        imageStyle={styles.backgroundImage}
        source={require('../../../../assets/images/hero_artwork.png')}
        style={styles.background}
      >
        <View style={styles.overlay}>
          {/* Top Section: Avatar & Info */}
          <View style={styles.topRow}>
            {/* Avatar */}
            <View style={styles.avatarContainer}>
              <View style={styles.avatarBorder}>
                <Image
                  resizeMode="cover"
                  source={getAvatarImage()}
                  style={styles.avatarImage}
                />
              </View>
              <Pressable style={styles.editButton} onPress={onEditPress}>
                <Pencil color="#FFFFFF" size={12} />
              </Pressable>
            </View>

            {/* User Info */}
            <View style={styles.userInfo}>
              <View style={styles.nameRow}>
                <Text style={styles.username} adjustsFontSizeToFit numberOfLines={1}>{username}</Text>
                <BadgeCheck color="#FFFFFF" fill="#A855F7" size={20} style={{ marginLeft: 6 }} />
              </View>
              <Text style={styles.levelText}>
                <Text style={{ color: '#9CA3AF' }}>Level </Text>
                <Text style={{ color: '#A855F7' }}>{currentLevel} </Text>
                <Text style={{ color: '#9CA3AF' }}>· {role}</Text>
              </Text>

              {/* XP Progress Bar Row */}
              <View style={styles.xpRow}>
                <View style={styles.xpBarWrapper}>
                  <AnimatedXPBar currentXP={xpIntoLevel} requiredXP={xpRequiredForLevel} height={6} />
                </View>
                <Text style={styles.xpText}>{xpIntoLevel.toLocaleString()} / {xpRequiredForLevel.toLocaleString()} XP</Text>
              </View>
            </View>
          </View>

          {/* Statistics Row */}
          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Flame color="#F97316" size={18} style={styles.statIcon} />
              <View style={styles.statTextCol}>
                <Text adjustsFontSizeToFit numberOfLines={1} style={styles.statValue}>
                  {streak}
                </Text>
                <Text numberOfLines={1} adjustsFontSizeToFit style={styles.statLabel}>
                  Streak
                </Text>
              </View>
            </View>
            <View style={styles.statDivider} />

            <View style={styles.statItem}>
              <Zap color="#EAB308" size={18} style={styles.statIcon} />
              <View style={styles.statTextCol}>
                <Text adjustsFontSizeToFit numberOfLines={1} style={styles.statValue}>
                  {totalXp.toLocaleString()}
                </Text>
                <Text numberOfLines={1} adjustsFontSizeToFit style={styles.statLabel}>
                  Total XP
                </Text>
              </View>
            </View>
            <View style={styles.statDivider} />

            <View style={styles.statItem}>
              <Trophy color="#FBBF24" size={18} style={styles.statIcon} />
              <View style={styles.statTextCol}>
                <Text adjustsFontSizeToFit numberOfLines={1} style={styles.statValue}>
                  {coins.toLocaleString()}
                </Text>
                <Text numberOfLines={1} adjustsFontSizeToFit style={styles.statLabel}>
                  Coins
                </Text>
              </View>
            </View>
            <View style={styles.statDivider} />

            <View style={styles.statItem}>
              <Diamond color="#E879F9" size={18} style={styles.statIcon} />
              <View style={styles.statTextCol}>
                <Text adjustsFontSizeToFit numberOfLines={1} style={styles.statValue}>
                  {gems.toLocaleString()}
                </Text>
                <Text numberOfLines={1} adjustsFontSizeToFit style={styles.statLabel}>
                  Gems
                </Text>
              </View>
            </View>
          </View>

          {/* Rank Card */}
          <View style={styles.rankCard}>
            <View style={styles.rankLeft}>
              <View style={styles.rankPlaceholder} />
              <View style={styles.rankTextContainer}>
                <Text style={styles.rankLabel}>CURRENT RANK</Text>
                <Text style={styles.rankValue}>{currentRankTier.toUpperCase()}</Text>
              </View>
            </View>
            <View style={styles.rankRight}>
              <Text style={styles.rankPercent}>Top {currentRankPercentile}%</Text>
              <ChevronRight color="#A855F7" size={16} />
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
    borderColor: 'rgba(255, 255, 255, 0.08)',
    backgroundColor: '#130C1C',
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
    backgroundColor: 'rgba(15, 10, 25, 0.45)',
  },

  // Top Row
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
  },
  avatarImage: {
    width: '100%',
    height: '100%',
    borderRadius: 42,
  },
  editButton: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: '#1F1533',
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1.5,
    borderColor: '#4C1D95',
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
    marginBottom: 2,
  },
  username: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 22,
    color: '#FFFFFF',
    letterSpacing: -0.2,
    flexShrink: 1,
  },
  levelText: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 13,
    marginBottom: 10,
  },

  // XP Row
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
    fontFamily: fontFamily.inter.medium,
    fontSize: 10,
    color: '#9CA3AF',
    alignSelf: 'flex-end',
  },

  // Stats Row
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    marginBottom: 16,
  },
  statItem: {
    flexDirection: 'column',
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
  },
  statIcon: {
    marginBottom: 6,
  },
  statTextCol: {
    alignItems: 'center',
  },
  statValue: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 14,
    color: '#FFFFFF',
    marginBottom: 2,
    textAlign: 'center',
  },
  statLabel: {
    fontFamily: fontFamily.inter.medium,
    fontSize: 10,
    color: '#9CA3AF',
    textAlign: 'center',
  },
  statDivider: {
    width: 1,
    height: 32,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },

  // Rank Card
  rankCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  rankLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
  },
  rankPlaceholder: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  rankTextContainer: {
    marginLeft: 12,
    flexShrink: 1,
  },
  rankLabel: {
    fontFamily: fontFamily.inter.medium,
    fontSize: 10,
    color: '#9CA3AF',
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  rankValue: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 18,
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  rankRight: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    marginLeft: 8,
  },
  rankPercent: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 13,
    color: '#A855F7',
    marginRight: 4,
  },
});
;

fs.writeFileSync('apps/mobile/src/features/profile/components/HeroCard.tsx', heroCardCode);
console.log('HeroCard updated.');
