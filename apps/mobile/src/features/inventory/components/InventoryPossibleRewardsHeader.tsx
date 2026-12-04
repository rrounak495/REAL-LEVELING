import React from 'react';
import { StyleSheet, View, Text } from 'react-native';
import { Gift, Sparkles } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { fontFamily } from '@/theme';

export function InventoryPossibleRewardsHeader() {
  const { t } = useTranslation();

  return (
    <View style={styles.container}>
      {/* Left side: Section Title & Description */}
      <View style={styles.leftSection}>
        <View style={styles.titleRow}>
          <View style={styles.giftIconCircle}>
            <Gift color="#C084FC" size={17} />
          </View>
          <Text style={styles.title}>
            {t('inventorySection.possibleRewards', 'Possible Rewards')}
          </Text>
        </View>

        <Text style={styles.description}>
          {t(
            'inventorySection.possibleRewardsSub',
            "Keep leveling up! You'll receive one random item from this collection when you reach the required level.",
          )}
        </Text>
      </View>

      {/* Right side: Surprise information pill card */}
      <View style={styles.surpriseCard}>
        <Sparkles color="#C084FC" size={13} style={styles.sparkleIcon} />
        <View style={styles.surpriseTextContainer}>
          <Text style={styles.surpriseTitle}>
            {t('inventorySection.allSurpriseTitle', 'All items are a surprise!')}
          </Text>
          <Text style={styles.surpriseSub}>
            {t(
              'inventorySection.allSurpriseSub',
              "You won't know what you get until you unlock it.",
            )}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    gap: 8,
  },
  leftSection: {
    flex: 1.15,
    paddingRight: 4,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  giftIconCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#1E1538',
    borderWidth: 1,
    borderColor: 'rgba(168, 85, 247, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: '#FFFFFF',
    fontSize: 15.5,
    fontFamily: fontFamily.inter.bold,
  },
  description: {
    color: '#94A3B8',
    fontSize: 11,
    fontFamily: fontFamily.inter.regular,
    lineHeight: 15,
  },
  surpriseCard: {
    flex: 0.95,
    backgroundColor: 'rgba(139, 92, 246, 0.12)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(168, 85, 247, 0.3)',
    paddingVertical: 8,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sparkleIcon: {
    marginTop: 1,
  },
  surpriseTextContainer: {
    flex: 1,
  },
  surpriseTitle: {
    color: '#FFFFFF',
    fontSize: 10.5,
    fontFamily: fontFamily.inter.bold,
    marginBottom: 1,
  },
  surpriseSub: {
    color: '#D8B4FE',
    fontSize: 9,
    fontFamily: fontFamily.inter.regular,
    lineHeight: 12,
  },
});
