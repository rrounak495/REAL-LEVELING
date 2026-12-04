import React from 'react';
import { StyleSheet, View, Text } from 'react-native';
import { Gift } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { fontFamily, useTheme } from '@/theme';

export function InventoryFooterPill() {
  const { t } = useTranslation();
  const { isLight } = useTheme();

  return (
    <View style={styles.container}>
      <View
        style={[styles.pill, isLight && { backgroundColor: '#FFFFFF', borderColor: '#E2E6EF' }]}
      >
        <Gift color={isLight ? '#7138D4' : '#C084FC'} size={15} />
        <Text style={[styles.text, isLight && { color: '#536174' }]}>
          {t('inventorySection.footerPill', 'Fitness today. Better rewards tomorrow.')}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    marginTop: 2,
    marginBottom: 24,
  },
  pill: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#0E0D1F',
    borderWidth: 1,
    borderColor: 'rgba(168, 85, 247, 0.28)',
    paddingVertical: 11,
    paddingHorizontal: 18,
    borderRadius: 22,
  },
  text: {
    color: '#E2E8F0',
    fontSize: 12.5,
    fontFamily: fontFamily.inter.semiBold,
  },
});
