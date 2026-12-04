import React from 'react';
import { StyleSheet, View, Text, Image } from 'react-native';
import { CheckCircle2 } from 'lucide-react-native';
import { useTheme, fontFamily } from '@theme';

const CARD_RADIUS = 16;
const ICON_SIZE = 48;
const ICON_RADIUS = 12;

export function FooterCard() {
  const { colors, isLight } = useTheme();

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: isLight ? '#FFFFFF' : '#13111C',
          borderColor: isLight ? '#E2E6EF' : 'rgba(255, 255, 255, 0.08)',
        },
      ]}
    >
      <View style={styles.left}>
        <View
          style={[
            styles.iconBox,
            {
              backgroundColor: isLight ? '#F6F7FB' : 'rgba(255, 255, 255, 0.04)',
            },
          ]}
        >
          <Image
            resizeMode="contain"
            source={require('../../../../assets/images/footer_logo.webp')}
            style={styles.logo}
          />
        </View>
        <View style={styles.textBox}>
          <Text numberOfLines={1} style={[styles.appName, { color: colors.text.primary }]}>
            REAL LEVELING
          </Text>
          <Text
            numberOfLines={1}
            style={[styles.version, { color: isLight ? '#536174' : colors.text.secondary }]}
          >
            Version 1.0.0
          </Text>
        </View>
      </View>

      <View style={[styles.pill, isLight && styles.pillLight]}>
        <CheckCircle2 color={isLight ? '#15803D' : '#4ADE80'} size={14} />
        <Text numberOfLines={1} style={[styles.pillText, isLight && styles.pillTextLight]}>
          Up to date
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: CARD_RADIUS,
    borderWidth: 1,
    height: 80,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconBox: {
    width: ICON_SIZE,
    height: ICON_SIZE,
    borderRadius: ICON_RADIUS,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
    flexShrink: 0,
  },
  logo: {
    width: '70%',
    height: '70%',
  },
  textBox: {
    flex: 1,
    justifyContent: 'center',
  },
  appName: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 15,
    letterSpacing: 0.2,
    lineHeight: 20,
    marginBottom: 2,
  },
  version: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 12,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    backgroundColor: 'rgba(74, 222, 128, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(74, 222, 128, 0.25)',
  },
  pillLight: {
    backgroundColor: '#DCFCE7',
    borderColor: '#86EFAC',
  },
  pillText: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 11,
    color: '#4ADE80',
    letterSpacing: 0.3,
  },
  pillTextLight: {
    color: '#15803D',
  },
});
