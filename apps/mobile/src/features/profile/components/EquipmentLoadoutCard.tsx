/**
 * src/features/profile/components/EquipmentLoadoutCard.tsx
 *
 * RPG Equipment & Cosmetic Loadout Card for the Profile screen.
 * Dynamic theme adaptation for Dark and Light modes.
 */
import React from 'react';
import { StyleSheet, View, Text, Pressable } from 'react-native';
import { Shield, Sparkles, Sword, Crown, ChevronRight } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useTheme, fontFamily } from '@theme';
import { useAvatarStore } from '@/store/avatar.store';
import { useInventoryQueries } from '@/hooks/useInventoryQueries';
import { useProfileQueries } from '@/hooks/useProfileQueries';
import { useTranslation } from 'react-i18next';

export function EquipmentLoadoutCard() {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors, isLight } = useTheme();
  const { profileData } = useProfileQueries();
  const { equipment } = useAvatarStore();
  const { items } = useInventoryQueries();

  const activeEquipment = profileData?.avatar?.equipment || equipment;

  const accentColor = isLight ? '#7138D4' : '#A78BFA';

  const slots = [
    {
      key: 'helmet_id',
      label: t('profile.head', 'HEAD'),
      icon: <Crown color={accentColor} size={16} />,
      equippedId: activeEquipment?.helmet_id,
    },
    {
      key: 'armor_id',
      label: t('profile.body', 'BODY'),
      icon: <Shield color={isLight ? '#2563EB' : '#60A5FA'} size={16} />,
      equippedId: activeEquipment?.armor_id,
    },
    {
      key: 'weapon_id',
      label: t('profile.weapon', 'WEAPON'),
      icon: <Sword color={isLight ? '#DC2626' : '#F87171'} size={16} />,
      equippedId: activeEquipment?.weapon_id,
    },
    {
      key: 'title_id',
      label: t('profile.titleSlot', 'TITLE'),
      icon: <Sparkles color={isLight ? '#D97706' : '#FBBF24'} size={16} />,
      equippedId: activeEquipment?.title_id,
    },
  ];

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: isLight ? '#FFFFFF' : '#13111C',
          borderColor: isLight ? '#E2E6EF' : 'rgba(255, 255, 255, 0.08)',
        },
      ]}
    >
      <View style={styles.header}>
        <Text style={[styles.headerTitle, { color: isLight ? '#536174' : colors.text.muted }]}>
          {t('profile.activeLoadout', 'ACTIVE LOADOUT')}
        </Text>
        <Pressable
          hitSlop={8}
          style={styles.manageBtn}
          onPress={() => router.push('/(app)/profile/inventory')}
        >
          <Text style={[styles.manageText, { color: accentColor }]}>
            {t('common.manage', 'MANAGE')}
          </Text>
          <ChevronRight color={accentColor} size={14} />
        </Pressable>
      </View>

      <View style={styles.slotGrid}>
        {slots.map((slot) => {
          const equippedItem = items.find((i: any) => i.id === slot.equippedId);
          const isEquipped = !!equippedItem;

          return (
            <Pressable
              key={slot.key}
              style={[
                styles.slotCard,
                {
                  backgroundColor: isLight ? '#F6F7FB' : 'rgba(255, 255, 255, 0.02)',
                  borderColor: isLight ? '#E2E6EF' : 'rgba(255, 255, 255, 0.06)',
                },
                isEquipped && (isLight ? styles.slotCardEquippedLight : styles.slotCardEquipped),
              ]}
              onPress={() => router.push('/(app)/profile/inventory')}
            >
              <View style={styles.slotHeader}>
                <View style={styles.slotIconWrap}>{slot.icon}</View>
                <Text
                  adjustsFontSizeToFit
                  numberOfLines={1}
                  style={[styles.slotLabel, { color: isLight ? '#536174' : colors.text.muted }]}
                >
                  {slot.label}
                </Text>
              </View>

              {isEquipped ? (
                <View style={styles.itemInfo}>
                  <Text numberOfLines={1} style={[styles.itemName, { color: colors.text.primary }]}>
                    {equippedItem.name}
                  </Text>
                  <Text style={[styles.itemRarity, isLight && styles.itemRarityLight]}>
                    {(equippedItem.rarity || 'Common').toUpperCase()}
                  </Text>
                </View>
              ) : (
                <View style={styles.emptyInfo}>
                  <Text
                    style={[styles.emptyText, { color: isLight ? '#78869A' : colors.text.muted }]}
                  >
                    {t('common.empty', 'Empty')}
                  </Text>
                </View>
              )}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitle: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 11,
    letterSpacing: 1.2,
  },
  manageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  manageText: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 11,
    color: '#A78BFA',
    letterSpacing: 0.8,
  },
  slotGrid: {
    flexDirection: 'row',
    gap: 6,
  },
  slotCard: {
    flex: 1,
    borderRadius: 8,
    borderWidth: 1,
    padding: 6,
    minHeight: 68,
    justifyContent: 'space-between',
  },
  slotCardEquipped: {
    backgroundColor: 'rgba(168, 85, 247, 0.06)',
    borderColor: 'rgba(168, 85, 247, 0.25)',
  },
  slotCardEquippedLight: {
    backgroundColor: 'rgba(113, 56, 212, 0.06)',
    borderColor: 'rgba(113, 56, 212, 0.25)',
  },
  slotHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  slotIconWrap: {
    width: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slotLabel: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 9,
    letterSpacing: 0,
    flexShrink: 1,
  },
  itemInfo: {
    gap: 2,
    marginTop: 4,
  },
  itemName: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 11,
  },
  itemRarity: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 8,
    color: '#FBBF24',
    letterSpacing: 0.5,
  },
  itemRarityLight: {
    color: '#D97706',
  },
  emptyInfo: {
    marginTop: 4,
  },
  emptyText: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 10,
    fontStyle: 'italic',
  },
});
