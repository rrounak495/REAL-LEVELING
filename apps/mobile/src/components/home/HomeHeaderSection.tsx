import React, { memo } from 'react';
import { View } from 'react-native';
import { HeaderGreeting } from './header/HeaderGreeting';
import { HeaderAvatar } from './header/HeaderAvatar';
import { HeaderActions } from './header/HeaderActions';
import { useAuthStore } from '@/store/auth.store';
import { useAvatarStore } from '@/store/avatar.store';
import { useProfileIdentityStore } from '@/store/profileIdentity.store';
import { useProfileQueries } from '@/hooks/useProfileQueries';
import { resolveDisplayUsername } from '@/features/profile/utils/profileIdentity';

export interface HomeHeaderSectionProps {
  greeting?: string;
  hunterLevel?: number;
  currentXp?: number;
  xpRequiredForNext?: number;
  onAvatarPress?: () => void;
}

export const HomeHeaderSection = memo(function HomeHeaderSection(props: HomeHeaderSectionProps) {
  const { greeting, hunterLevel, currentXp, xpRequiredForNext, onAvatarPress } = props;

  const user = useAuthStore((s) => s.user);
  const cachedIdentity = useProfileIdentityStore((s) => s.identity);
  const { profileData } = useProfileQueries();
  const avatarUrl = useAvatarStore((s) => s.avatarUrl);
  const getAvatarImage = useAvatarStore((s) => s.getAvatarImage);
  const avatarSource = getAvatarImage();

  const hunterName = resolveDisplayUsername({
    profile: profileData?.profile,
    authUser: user,
    cached: cachedIdentity,
    defaultFallback: 'LEVELER',
  });
  const effectiveAvatarUri =
    avatarUrl || profileData?.profile?.avatar_url || user?.user_metadata?.avatar_url || null;

  return (
    <View
      accessibilityRole="header"
      className="flex-row items-center w-full"
      style={{ paddingTop: 8, paddingBottom: 8 }}
    >
      {/* LEFT - Avatar */}
      <HeaderAvatar
        imageSource={avatarSource}
        imageUri={effectiveAvatarUri}
        onPress={onAvatarPress}
      />

      {/* CENTER - Greeting + Name + Level */}
      <View style={{ flex: 1, paddingHorizontal: 14 }}>
        <HeaderGreeting
          currentXp={currentXp}
          greeting={greeting}
          hunterLevel={hunterLevel}
          hunterName={hunterName}
          xpRequiredForNext={xpRequiredForNext}
        />
      </View>

      {/* RIGHT - Actions (Notification + Settings) */}
      <HeaderActions />
    </View>
  );
});
