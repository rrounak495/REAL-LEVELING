import React from 'react';
import { StyleSheet, View, Text, ScrollView, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import Animated, { FadeInDown, FadeIn } from 'react-native-reanimated';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { GlassCard } from '@/components/ui/GlassCard';
import { colors, fontFamily, spacing, useTheme } from '@theme';
import { Lock } from 'lucide-react-native';

export default function GuildScreen() {
  const { isLight } = useTheme();
  // eslint-disable-next-line unused-imports/no-unused-vars
  const router = useRouter();
  // eslint-disable-next-line unused-imports/no-unused-vars
  const { width } = useWindowDimensions();

  return (
    <ScreenContainer>
      <StatusBar style={isLight ? 'dark' : 'light'} />
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <Animated.View entering={FadeInDown.duration(600).springify()}>
          <View style={styles.header}>
            <Text style={[styles.headerTitle, isLight && { color: '#172033' }]}>
              LEVELER GUILDS
            </Text>
            <Text style={[styles.headerSubtitle, isLight && { color: '#536174' }]}>
              Top levelers are gathering.
            </Text>
          </View>
        </Animated.View>

        <Animated.View entering={FadeIn.delay(200).duration(800)}>
          <GlassCard
            padding={32}
            style={[
              styles.lockedCard,
              isLight && { backgroundColor: '#FFFFFF', borderColor: '#E2E6EF' },
            ]}
          >
            <View style={styles.iconContainer}>
              <Lock color={colors.text.gold} size={48} />
            </View>
            <Text style={styles.lockedTitle}>RESTRICTED CLEARANCE</Text>
            <Text style={[styles.lockedDescription, isLight && { color: '#536174' }]}>
              The Guild System is currently restricted to Elite Levelers. Global synchronization and
              alliance formation protocols will unlock in a future system update.
            </Text>
            <View style={styles.statusBadge}>
              <Text style={styles.statusText}>STATUS: ENCRYPTED</Text>
            </View>
          </GlassCard>
        </Animated.View>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: spacing.screenHorizontal,
    paddingTop: 40,
    paddingBottom: 80,
    flexGrow: 1,
    justifyContent: 'center',
  },
  header: { marginBottom: 40, alignItems: 'center' },
  headerTitle: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 36,
    color: colors.text.primary,
    letterSpacing: 2,
    marginBottom: 8,
    textAlign: 'center',
  },
  headerSubtitle: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 16,
    color: colors.purple[300],
    letterSpacing: 1,
    textAlign: 'center',
  },
  lockedCard: {
    alignItems: 'center',
    borderColor: 'rgba(252, 211, 77, 0.3)',
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  iconContainer: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: 'rgba(252, 211, 77, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
    borderWidth: 1,
    borderColor: 'rgba(252, 211, 77, 0.2)',
  },
  lockedTitle: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 28,
    color: colors.text.gold,
    letterSpacing: 2,
    marginBottom: 16,
    textAlign: 'center',
  },
  lockedDescription: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 15,
    color: colors.text.secondary,
    lineHeight: 24,
    textAlign: 'center',
    marginBottom: 32,
  },
  statusBadge: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: 'rgba(252, 211, 77, 0.1)',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(252, 211, 77, 0.3)',
  },
  statusText: {
    fontFamily: fontFamily.mono.semiBold,
    fontSize: 12,
    color: colors.text.gold,
    letterSpacing: 2,
  },
});
