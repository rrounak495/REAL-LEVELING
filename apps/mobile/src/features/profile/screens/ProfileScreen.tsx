/* eslint-disable react-hooks/immutability */
import React, { useState } from 'react';
import { StyleSheet, View, Text, Alert, RefreshControl, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import {
  TrendingUp,
  Award,
  Backpack,
  Bell,
  Paintbrush,
  Globe,
  Headset,
  ShieldCheck,
  FileText,
  RotateCcw,
} from 'lucide-react-native';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { useBottomTabBarPadding } from '@/components/navigation/FloatingTabBar';
import { ProfileHeader } from '../components/ProfileHeader';
import { HeroCard } from '../components/HeroCard';
import { RpgStatsCard } from '../components/RpgStatsCard';
import { AchievementsPreviewCard } from '../components/AchievementsPreviewCard';
import { ProfileSkeleton } from '../components/ProfileSkeleton';
import { MenuItem } from '../components/MenuItem';
import { SectionLabel } from '../components/SectionLabel';
import { FooterCard } from '../components/FooterCard';
import { InviteFriendsBanner } from '../components/InviteFriendsBanner';
import { LogoutButton } from '../components/LogoutButton';
import { DeleteAccountButton } from '../components/DeleteAccountButton';
import { EditProfileModal } from '../components/EditProfileModal';
import { useProfileQueries } from '@/hooks/useProfileQueries';
import { useTranslation } from 'react-i18next';
import { fontFamily } from '@theme';
import Animated from 'react-native-reanimated';

// ─── Global Design Tokens ──────────────────────────────────────────────────────────
export const PROFILE_TOKENS = {
  purple: '#A78BFA',
  blue: '#60A5FA',
  green: '#4ADE80',
  red: '#F87171',
  purpleBg: 'rgba(167, 139, 250, 0.08)',
  blueBg: 'rgba(96, 165, 250, 0.08)',
  greenBg: 'rgba(74, 222, 128, 0.08)',
  purpleBorder: 'rgba(167, 139, 250, 0.3)',
  blueBorder: 'rgba(96, 165, 250, 0.3)',
  greenBorder: 'rgba(74, 222, 128, 0.3)',
  bottomPadding: 40,
} as const;

// ─── Animated Wrapper ──────────────────────────────────────────────────────────
const AnimatedItem = ({ children }: { children?: React.ReactNode; index?: number }) => {
  return <View style={styles.itemWrapper}>{children}</View>;
};

export function ProfileScreen() {
  const bottomPadding = useBottomTabBarPadding();
  const router = useRouter();
  const { t } = useTranslation();
  const { profileData, isLoading, isRefetching, error, refetchProfile } = useProfileQueries();
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  let idx = 0;

  const { purple, blue, green, purpleBg, blueBg, greenBg, purpleBorder, blueBorder, greenBorder } =
    PROFILE_TOKENS;

  const rpgGroup = {
    id: 'rpg',
    label: t('profile.rpgLogs', 'RPG LOGS & INVENTORY'),
    items: [
      {
        key: 'progress',
        icon: <TrendingUp color={purple} size={22} />,
        bg: purpleBg,
        bc: purpleBorder,
        title: t('profile.yourProgress', 'Your Progress'),
        subtitle: t('profile.yourProgressSub', 'Stats, Analytics & History'),
        route: '/(app)/profile/progress',
      },
      {
        key: 'achievements',
        icon: <Award color={purple} size={22} />,
        bg: purpleBg,
        bc: purpleBorder,
        title: t('profile.achievementsMenu', 'Achievements'),
        subtitle: t('profile.achievementsMenuSub', 'Badges, Milestones & Rewards'),
        route: '/(app)/profile/achievements',
      },
      {
        key: 'inventory',
        icon: <Backpack color={purple} size={22} />,
        bg: purpleBg,
        bc: purpleBorder,
        title: t('profile.inventory', 'Inventory'),
        subtitle: t('profile.inventorySub', 'Equipment, Titles & Skins'),
        route: '/(app)/profile/inventory',
      },
    ],
  };

  const preferencesGroup = {
    id: 'preferences',
    label: t('profile.preferences', 'PREFERENCES'),
    items: [
      {
        key: 'notifications',
        icon: <Bell color={blue} size={22} />,
        bg: blueBg,
        bc: blueBorder,
        title: t('profile.notificationsMenu', 'Notifications'),
        subtitle: t('profile.notificationsMenuSub', 'Manage Alerts & Reminders'),
        route: '/(app)/profile/notifications',
      },
      {
        key: 'appearance',
        icon: <Paintbrush color={blue} size={22} />,
        bg: blueBg,
        bc: blueBorder,
        title: t('profile.appearanceMenu', 'Appearance'),
        subtitle: t('profile.appearanceMenuSub', 'Theme, Dark Mode & Fonts'),
        route: '/(app)/profile/appearance',
      },
      {
        key: 'language',
        icon: <Globe color={blue} size={22} />,
        bg: blueBg,
        bc: blueBorder,
        title: t('profile.languageMenu', 'Language'),
        subtitle: t('profile.languageMenuSub', 'Change App Language'),
        route: '/(app)/profile/language',
      },
    ],
  };

  const supportGroup = {
    id: 'support',
    label: t('profile.supportLegal', 'SUPPORT & LEGAL'),
    items: [
      {
        key: 'support',
        icon: <Headset color={green} size={22} />,
        bg: greenBg,
        bc: greenBorder,
        title: t('profile.helpSupportMenu', 'Help & Support'),
        subtitle: t('profile.helpSupportMenuSub', 'FAQs, Contact & Tickets'),
        route: '/(app)/profile/support',
      },
      {
        key: 'privacy',
        icon: <ShieldCheck color={green} size={22} />,
        bg: greenBg,
        bc: greenBorder,
        title: t('profile.privacyMenu', 'Privacy Policy'),
        subtitle: t('profile.privacyMenuSub', 'How we protect your data'),
        route: '/(app)/profile/privacy',
      },
      {
        key: 'terms',
        icon: <FileText color={green} size={22} />,
        bg: greenBg,
        bc: greenBorder,
        title: t('profile.termsMenu', 'Terms & Conditions'),
        subtitle: t('profile.termsMenuSub', 'Rules and guidelines'),
        route: '/(app)/profile/terms',
      },
    ],
  };

  const handlePress = (route: string) => {
    if (route) {
      router.push(route as Parameters<typeof router.push>[0]);
      return;
    }
    Alert.alert(t('common.notice', 'Notice'), 'Screen is currently under development.');
  };

  return (
    <ScreenContainer style={styles.screen}>
      <Animated.ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: bottomPadding + PROFILE_TOKENS.bottomPadding },
        ]}
        refreshControl={
          <RefreshControl
            colors={['#A855F7']}
            refreshing={isRefetching}
            tintColor="#A855F7"
            onRefresh={refetchProfile}
          />
        }
        showsVerticalScrollIndicator={false}
        style={styles.scroll}
      >
        {/* Loading Skeleton */}
        {isLoading && !profileData ? (
          <ProfileSkeleton />
        ) : error && !profileData ? (
          /* Error State with Retry */
          <View style={styles.errorContainer}>
            <Text style={styles.errorTitle}>Unable to load your profile</Text>
            <Text style={styles.errorSubtitle}>
              Please check your network connection and try again.
            </Text>
            <Pressable style={styles.retryBtn} onPress={refetchProfile}>
              <RotateCcw color="#FFFFFF" size={16} />
              <Text style={styles.retryBtnText}>Retry</Text>
            </Pressable>
          </View>
        ) : (
          <>
            {/* Profile Header */}
            <AnimatedItem index={idx++}>
              <ProfileHeader onSettingsPress={() => setIsEditModalOpen(true)} />
            </AnimatedItem>

            {/* RPG Hero Card Centerpiece */}
            <AnimatedItem index={idx++}>
              <HeroCard onEditPress={() => setIsEditModalOpen(true)} />
            </AnimatedItem>

            {/* RPG Section */}
            <View style={styles.section}>
              <AnimatedItem index={idx++}>
                <SectionLabel label="RPG" tintColor={purple} />
              </AnimatedItem>
              <View style={styles.cardStack}>
                {rpgGroup.items.map((item) => (
                  <AnimatedItem key={item.title} index={idx++}>
                    <MenuItem
                      icon={item.icon}
                      iconBgColor={item.bg}
                      iconBorderColor={item.bc}
                      subtitle={item.subtitle}
                      title={item.title}
                      onPress={() => handlePress(item.route)}
                    />
                  </AnimatedItem>
                ))}
              </View>
            </View>

            {/* RPG Character Stats */}
            <AnimatedItem index={idx++}>
              <RpgStatsCard />
            </AnimatedItem>

            {/* Achievements Preview */}
            <AnimatedItem index={idx++}>
              <AchievementsPreviewCard />
            </AnimatedItem>

            {/* ── Preferences ────────────────────────────────────────────── */}
            <View style={styles.section}>
              <AnimatedItem index={idx++}>
                <SectionLabel label={preferencesGroup.label} tintColor={blue} />
              </AnimatedItem>
              <View style={styles.cardStack}>
                {preferencesGroup.items.map((item) => (
                  <AnimatedItem key={item.title} index={idx++}>
                    <MenuItem
                      icon={item.icon}
                      iconBgColor={item.bg}
                      iconBorderColor={item.bc}
                      subtitle={item.subtitle}
                      title={item.title}
                      onPress={() => handlePress(item.route)}
                    />
                  </AnimatedItem>
                ))}
              </View>
            </View>

            {/* ── Support & Legal ────────────────────────────────────────── */}
            <View style={styles.section}>
              <AnimatedItem index={idx++}>
                <SectionLabel label={supportGroup.label} tintColor={green} />
              </AnimatedItem>
              <View style={styles.cardStack}>
                {supportGroup.items.map((item) => (
                  <AnimatedItem key={item.title} index={idx++}>
                    <MenuItem
                      icon={item.icon}
                      iconBgColor={item.bg}
                      iconBorderColor={item.bc}
                      subtitle={item.subtitle}
                      title={item.title}
                      onPress={() => handlePress(item.route)}
                    />
                  </AnimatedItem>
                ))}
              </View>
            </View>

            {/* ── Invite Your Friends Banner ─────────────────────────────── */}
            <AnimatedItem index={idx++}>
              <InviteFriendsBanner />
            </AnimatedItem>

            {/* â”€â”€ Account Actions â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
            <View style={styles.section}>
              <AnimatedItem index={idx++}>
                <SectionLabel label="ACCOUNT" />
              </AnimatedItem>
              <View style={styles.cardStack}>
                <AnimatedItem index={idx++}>
                  <FooterCard />
                </AnimatedItem>
                <AnimatedItem index={idx++}>
                  <LogoutButton />
                </AnimatedItem>
                <AnimatedItem index={idx++}>
                  <DeleteAccountButton />
                </AnimatedItem>
              </View>
            </View>
          </>
        )}
      </Animated.ScrollView>

      {/* Edit Profile Modal */}
      <EditProfileModal visible={isEditModalOpen} onClose={() => setIsEditModalOpen(false)} />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  screen: {
    paddingHorizontal: 20,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: 8,
    gap: 20,
  },
  section: {
    gap: 12,
  },
  cardStack: {
    gap: 12,
  },
  errorContainer: {
    paddingVertical: 60,
    alignItems: 'center',
    gap: 12,
  },
  errorTitle: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 20,
    color: '#FFFFFF',
    letterSpacing: 1,
  },
  errorSubtitle: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.5)',
    textAlign: 'center',
    maxWidth: 280,
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#9333EA',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    marginTop: 8,
  },
  retryBtnText: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 14,
    color: '#FFFFFF',
  },
  itemWrapper: {
    width: '100%',
  },
});
