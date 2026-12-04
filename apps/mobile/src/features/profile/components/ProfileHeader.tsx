import React from 'react';
import { StyleSheet, View, Text, Pressable } from 'react-native';
import { Settings } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useTheme, fontFamily } from '@theme';
import { useAuthStore } from '@/store/auth.store';
import { useAvatarStore } from '@/store/avatar.store';
import { useInventoryQueries } from '@/hooks/useInventoryQueries';
import { useProfileQueries } from '@/hooks/useProfileQueries';
import { useProfileIdentityStore } from '@/store/profileIdentity.store';
import { resolveDisplayUsername } from '@/features/profile/utils/profileIdentity';
import { useTranslation } from 'react-i18next';

interface ProfileHeaderProps {
  onSettingsPress?: () => void;
}

export function ProfileHeader({ onSettingsPress }: ProfileHeaderProps) {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors, isLight } = useTheme();
  const { user } = useAuthStore();
  const cachedIdentity = useProfileIdentityStore((s) => s.identity);
  const { profileData } = useProfileQueries();
  const { equipment } = useAvatarStore();
  const { items } = useInventoryQueries();

  const equippedTitleId = profileData?.avatar?.equipment?.title_id || equipment?.title_id;
  const equippedTitleItem = items.find((item: any) => item.id === equippedTitleId);
  const titleDisplay = equippedTitleItem ? equippedTitleItem.name : null;

  const displayName = resolveDisplayUsername({
    profile: profileData?.profile,
    authUser: user,
    cached: cachedIdentity,
    defaultFallback: 'Player',
  });

  const handleSettingsPress = () => {
    if (onSettingsPress) {
      onSettingsPress();
    } else {
      router.push('/(app)/profile/appearance');
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.leftContent}>
        <View style={[styles.accentLine, isLight && styles.accentLineLight]} />
        <View style={styles.titleContainer}>
          <Text style={[styles.title, { color: colors.text.primary }]}>
            {t('profile.title', 'PROFILE').toUpperCase()}
          </Text>
          <Text
            numberOfLines={1}
            style={[styles.subtitle, { color: isLight ? '#536174' : colors.text.muted }]}
          >
            {displayName.toUpperCase()} {titleDisplay ? `• ${titleDisplay.toUpperCase()}` : ''}
          </Text>
        </View>
      </View>

      <Pressable
        accessibilityLabel="Settings"
        accessibilityRole="button"
        style={({ pressed }) => [
          styles.settingsButton,
          {
            backgroundColor: isLight ? '#FFFFFF' : 'rgba(255, 255, 255, 0.05)',
            borderColor: isLight ? '#E2E6EF' : 'rgba(255, 255, 255, 0.08)',
          },
          pressed && styles.settingsPressed,
        ]}
        onPress={handleSettingsPress}
      >
        <Settings color={isLight ? '#536174' : colors.text.secondary} size={20} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 6,
    paddingBottom: 4,
    width: '100%',
  },
  leftContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 12,
  },
  accentLine: {
    width: 3,
    height: 30,
    backgroundColor: '#8B5CF6',
    borderRadius: 2,
    marginRight: 12,
  },
  accentLineLight: {
    backgroundColor: '#7138D4',
  },
  titleContainer: {
    flex: 1,
  },
  title: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 22,
    letterSpacing: 2,
  },
  subtitle: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 11,
    letterSpacing: 0.5,
    marginTop: 1,
  },
  settingsButton: {
    width: 44,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingsPressed: {
    opacity: 0.7,
    transform: [{ scale: 0.95 }],
  },
});
