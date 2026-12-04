import React from 'react';
import { StyleSheet, Pressable, Text, View } from 'react-native';
import { Trash2 } from 'lucide-react-native';
import { useTheme, fontFamily } from '@theme';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

const CARD_RADIUS = 16;
const ICON_SIZE = 48;
const ICON_RADIUS = 12;

export function DeleteAccountButton() {
  const router = useRouter();
  const { isLight } = useTheme();
  const { t } = useTranslation();

  return (
    <Pressable
      accessibilityLabel="Delete your account"
      accessibilityRole="button"
      style={({ pressed }) => [pressed && styles.pressed]}
      onPress={() => router.push('/(app)/profile/delete-account')}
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
          <Trash2 color={isLight ? '#DC2626' : '#F87171'} size={22} />
        </View>

        <View style={styles.textBox}>
          <Text
            numberOfLines={1}
            style={[styles.title, { color: isLight ? '#DC2626' : '#F87171' }]}
          >
            {t('profile.deleteAccount', 'Delete Account')}
          </Text>
          <Text
            numberOfLines={1}
            style={[styles.subtitle, { color: isLight ? '#991B1B' : 'rgba(239, 68, 68, 0.6)' }]}
          >
            {t('profile.deleteAccountSub', 'Permanently remove your data')}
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
