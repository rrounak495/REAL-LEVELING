import React from 'react';
import { View, Text, StyleSheet, Switch, Platform } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useAuthStore } from '@/store/auth.store';
import { useTheme } from '@theme';
import { useFriendPrivacy } from '../hooks/useFriendPrivacy';

function ShieldStarIcon({ size = 22, color = '#C084FC' }: { size?: number; color?: string }) {
  return (
    <Svg fill="none" height={size} viewBox="0 0 24 24" width={size}>
      {/* Outer Shield Outline */}
      <Path
        d="M12 2L4 5v6.5c0 5.25 3.5 10.15 8 11.5 4.5-1.35 8-6.25 8-11.5V5l-8-3z"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.8"
      />
      {/* Center 5-pointed Star */}
      <Path
        d="M12 7.2l1.15 2.5 2.7.35-2 1.85.5 2.65L12 13.25l-2.35 1.3.5-2.65-2-1.85 2.7-.35L12 7.2z"
        fill={color}
      />
    </Svg>
  );
}

export function FriendPrivacyCard() {
  const { user: authUser } = useAuthStore();
  const currentUserId = authUser?.id;

  const { isLight } = useTheme();
  const { isPrivate, isLoading, isUpdating, togglePrivacy } = useFriendPrivacy(currentUserId);

  return (
    <View
      accessibilityLabel="Hide your profile from your friends privacy toggle"
      accessibilityRole="none"
      style={[
        styles.container,
        isLight && {
          backgroundColor: '#FFFFFF',
          borderColor: '#E2E6EF',
          shadowColor: 'rgba(0,0,0,0.06)',
        },
      ]}
    >
      {/* 1. Shield Icon in Rounded Purple Container */}
      <View
        style={[
          styles.iconContainer,
          isLight && { backgroundColor: '#FAF5FF', borderColor: '#E9D5FF' },
        ]}
      >
        <ShieldStarIcon color="#C084FC" size={22} />
      </View>

      {/* 2. Title & Informative Description */}
      <View style={styles.contentColumn}>
        <Text style={[styles.titleText, isLight && { color: '#172033' }]}>
          Hide your profile from your friends
        </Text>
        <Text style={[styles.descriptionText, isLight && { color: '#536174' }]}>
          When enabled, your name, level, profile photo, and Real Leveling account will be hidden
          from your friends. They won't be able to search or view your profile.
        </Text>
      </View>

      {/* 3. Glowing Purple Toggle Switch */}
      <View style={styles.switchWrapper}>
        <Switch
          accessibilityHint="Toggles visibility of your profile to friends"
          accessibilityLabel="Hide profile from friends switch"
          disabled={isLoading || isUpdating}
          ios_backgroundColor={isLight ? '#E2E6EF' : '#26173E'}
          style={Platform.OS === 'ios' ? styles.iosSwitch : undefined}
          thumbColor="#FFFFFF"
          trackColor={{
            false: isLight ? '#CBD5E1' : '#26173E',
            true: isLight ? '#7138D4' : '#7C3AED',
          }}
          value={isPrivate}
          onValueChange={togglePrivacy}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(12, 7, 26, 0.95)',
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: 'rgba(168, 85, 247, 0.45)',
    shadowColor: '#A855F7',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 6,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginBottom: 16,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: 'rgba(168, 85, 247, 0.5)',
    backgroundColor: 'rgba(124, 58, 237, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  contentColumn: {
    flex: 1,
    marginLeft: 12,
    marginRight: 8,
  },
  titleText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
    letterSpacing: 0.2,
    marginBottom: 3,
    includeFontPadding: false,
  },
  descriptionText: {
    color: '#9CA3AF',
    fontSize: 10.5,
    fontWeight: '400',
    lineHeight: 14.5,
    includeFontPadding: false,
  },
  switchWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  iosSwitch: {
    transform: [{ scaleX: 0.9 }, { scaleY: 0.9 }],
  },
});
