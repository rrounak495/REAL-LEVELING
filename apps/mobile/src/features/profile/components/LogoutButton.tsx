import React from 'react';
import { StyleSheet, Pressable, Text, View, Alert } from 'react-native';
import { LogOut } from 'lucide-react-native';
import { useTheme, fontFamily } from '@theme';
import { useAuthStore } from '@/store/auth.store';
import { useProgressionStore } from '@/store/progression.store';
import { useAvatarStore } from '@/store/avatar.store';
import { useTranslation } from 'react-i18next';

const CARD_RADIUS = 16;
const ICON_SIZE = 48;
const ICON_RADIUS = 12;

export function LogoutButton() {
  const { isLight } = useTheme();
  const signOut = useAuthStore((s) => s.signOut);
  const { t } = useTranslation();

  const handleLogoutPress = () => {
    Alert.alert(
      t('profile.logoutConfirmTitle', 'Log Out'),
      t('profile.logoutConfirmMsg', 'Are you sure you want to sign out of your account?'),
      [
        { text: t('common.cancel', 'Cancel'), style: 'cancel' },
        {
          text: t('profile.logout', 'Log Out'),
          style: 'destructive',
          onPress: async () => {
            // Reset in-memory stores first
            useProgressionStore.getState().reset();
            useAvatarStore.setState({
              gender: 'male',
              currentStageLevel: 1,
              equipment: {},
              avatarUrl: null,
              isUploading: false,
            });
            await signOut();
          },
        },
      ],
    );
  };

  return (
    <Pressable
      accessibilityLabel="Log out of your account"
      accessibilityRole="button"
      style={({ pressed }) => [pressed && styles.pressed]}
      onPress={handleLogoutPress}
    >
      <View
        style={[
          styles.card,
          {
            backgroundColor: isLight ? '#FEF2F2' : 'rgba(239, 68, 68, 0.04)',
            borderColor: isLight ? '#FECACA' : 'rgba(239, 68, 68, 0.25)',
          },
        ]}
      >
        <View
          style={[
            styles.iconBox,
            {
              backgroundColor: isLight ? '#FEE2E2' : 'rgba(239, 68, 68, 0.1)',
            },
          ]}
        >
          <LogOut color={isLight ? '#DC2626' : '#F87171'} size={22} />
        </View>

        <View style={styles.textBox}>
          <Text
            numberOfLines={1}
            style={[styles.title, { color: isLight ? '#DC2626' : '#F87171' }]}
          >
            {t('profile.logout', 'Log Out')}
          </Text>
          <Text
            numberOfLines={1}
            style={[styles.subtitle, { color: isLight ? '#991B1B' : 'rgba(239, 68, 68, 0.6)' }]}
          >
            {t('profile.logoutSub', 'Sign out from this device')}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: CARD_RADIUS,
    borderWidth: 1,
    height: 80,
  },
  pressed: {
    opacity: 0.65,
    transform: [{ scale: 0.98 }],
  },
  iconBox: {
    width: ICON_SIZE,
    height: ICON_SIZE,
    borderRadius: ICON_RADIUS,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
    flexShrink: 0,
  },
  textBox: {
    flex: 1,
    justifyContent: 'center',
  },
  title: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 15,
    letterSpacing: 0.2,
    lineHeight: 20,
    marginBottom: 2,
  },
  subtitle: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 12,
    letterSpacing: 0.1,
    lineHeight: 16,
  },
});
