/**
 * src/features/settings/screens/NotificationsScreen.tsx
 *
 * Pixel-accurate Notifications Screen matching official product design reference.
 * Features:
 * - Fullscreen layout with hidden system status bar
 * - Custom header with back button and centered "Notifications" title
 * - Hero card with REAL LEVELING tag, "Stay In The Loop", and 3D Bell illustration
 * - Essential Notifications section (Account Updates, Payments & Subscriptions, Important Announcements)
 * - Gameplay & Social section (Achievements & Progress, Social Activity, Challenges & Competitions)
 * - Quiet Hours section with interactive Do Not Disturb modal (time range & status)
 * - Notification Preferences card with system settings integration
 * - Real backend persistence to Supabase notification_preferences
 * - Automatic optimistic updates and error recovery
 */
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  Linking,
  Alert,
  Modal,
  StatusBar as RNStatusBar,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import {
  ArrowLeft,
  User,
  CreditCard,
  Megaphone,
  Trophy,
  Users,
  Swords,
  Moon,
  Settings,
  ChevronRight,
  Lock,
  ShieldAlert,
  Check,
  X,
} from 'lucide-react-native';
import { NotificationBellIllustration } from '../components/NotificationBellIllustration';
import { useSettingsQueries } from '@/hooks/useSettingsQueries';
import { usePushNotifications } from '@/hooks/usePushNotifications';
import { fontFamily, useAppTheme } from '@/theme';

const DND_PRESETS = [
  { label: '10:00 PM – 8:00 AM (Default)', start: '22:00:00', end: '08:00:00' },
  { label: '11:00 PM – 7:00 AM (Night Owl)', start: '23:00:00', end: '07:00:00' },
  { label: '9:00 PM – 6:00 AM (Early Bird)', start: '21:00:00', end: '06:00:00' },
  { label: 'All Day (Silence All)', start: '00:00:00', end: '23:59:59' },
];

export function NotificationsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors: themeColors, isLight } = useAppTheme();

  const { notificationPrefs, updateNotificationPrefs, isUpdatingNotifications } =
    useSettingsQueries();

  const { isGranted, permissionStatus, requestPermissions } = usePushNotifications();

  const [dndModalVisible, setDndModalVisible] = useState(false);

  // Hide system status bar for fullscreen immersion
  useEffect(() => {
    RNStatusBar.setHidden(true, 'fade');
    return () => {
      RNStatusBar.setHidden(false, 'fade');
    };
  }, []);

  // Format 24h time to 12h readable time
  const formatTime12h = (timeString?: string | null) => {
    if (!timeString) return '';
    const parts = timeString.split(':');
    const hour = parseInt(parts[0] || '0', 10);
    const minute = parts[1] || '00';
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const formattedHour = hour % 12 === 0 ? 12 : hour % 12;
    return `${formattedHour}:${minute} ${ampm}`;
  };

  const dndEnabled = Boolean((notificationPrefs as any)?.dnd_enabled);
  const quietStart = notificationPrefs?.quiet_hours_start || '22:00:00';
  const quietEnd = notificationPrefs?.quiet_hours_end || '08:00:00';

  const dndDisplayText = dndEnabled
    ? `${formatTime12h(quietStart)} – ${formatTime12h(quietEnd)}`
    : 'Off';

  // Toggle single preference with OS permission check
  const handleToggle = async (key: string, currentValue: boolean) => {
    const nextValue = !currentValue;

    if (nextValue && !isGranted) {
      const status = await requestPermissions();
      if (status !== 'granted') {
        Alert.alert(
          'Notifications Permission',
          'Please enable notifications in your device settings to receive alerts.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Open Settings', onPress: () => Linking.openSettings() },
          ],
        );
        return;
      }
    }

    try {
      await updateNotificationPrefs({ [key]: nextValue });
    } catch {
      Alert.alert('Error', 'Failed to update notification preference. Please try again.');
    }
  };

  // Toggle DND in modal
  const handleToggleDnd = async () => {
    try {
      await updateNotificationPrefs({ dnd_enabled: !dndEnabled });
    } catch {
      Alert.alert('Error', 'Failed to update Do Not Disturb setting.');
    }
  };

  // Select DND preset time window
  const handleSelectPreset = async (preset: (typeof DND_PRESETS)[number]) => {
    try {
      await updateNotificationPrefs({
        dnd_enabled: true,
        quiet_hours_start: preset.start,
        quiet_hours_end: preset.end,
      });
      setDndModalVisible(false);
    } catch {
      Alert.alert('Error', 'Failed to update quiet hours schedule.');
    }
  };

  const prefs = (notificationPrefs || {}) as Record<string, any>;

  return (
    <View
      style={[
        styles.container,
        { paddingTop: 16, backgroundColor: isLight ? themeColors.bg.void : '#03030A' },
      ]}
    >
      <StatusBar hidden={true} />

      {/* ── Custom App Header ── */}
      <View style={[styles.header, { backgroundColor: isLight ? themeColors.bg.void : '#03030A' }]}>
        <TouchableOpacity
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          style={styles.backBtn}
          onPress={() => router.back()}
        >
          <ArrowLeft color={isLight ? themeColors.text.primary : '#FFFFFF'} size={24} />
        </TouchableOpacity>
        <Text
          style={[styles.headerTitle, { color: isLight ? themeColors.text.primary : '#FFFFFF' }]}
        >
          Notifications
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 24) + 20 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* ── OS Permission Warning Banner (if disabled) ── */}
        {!isGranted && permissionStatus !== null && (
          <TouchableOpacity
            activeOpacity={0.8}
            style={styles.warningBanner}
            onPress={() => Linking.openSettings()}
          >
            <ShieldAlert color="#EAB308" size={22} style={{ marginRight: 10 }} />
            <View style={{ flex: 1 }}>
              <Text style={styles.warningTitle}>Notifications Disabled</Text>
              <Text style={styles.warningText}>
                Push notifications are disabled in your device settings. Tap to enable.
              </Text>
            </View>
            <ChevronRight color="#EAB308" size={18} />
          </TouchableOpacity>
        )}

        {/* ── Hero Card ── */}
        <LinearGradient
          colors={
            isLight
              ? (['#F3E8FF', '#FAF5FF', '#FFFFFF'] as const)
              : (['#1E1238', '#110C24', '#090616'] as const)
          }
          end={{ x: 1, y: 1 }}
          start={{ x: 0, y: 0 }}
          style={[
            styles.heroCard,
            { borderColor: isLight ? 'rgba(168, 85, 247, 0.25)' : 'rgba(147, 95, 248, 0.35)' },
          ]}
        >
          <View style={styles.heroContentRow}>
            {/* Left Texts */}
            <View style={styles.heroTextContainer}>
              <Text style={styles.brandTag}>REAL LEVELING</Text>
              <Text
                style={[
                  styles.heroTitle,
                  { color: isLight ? themeColors.text.primary : '#FFFFFF' },
                ]}
              >
                Stay In The <Text style={styles.heroTitleAccent}>Loop</Text>
              </Text>
              <Text
                style={[
                  styles.heroSubtitle,
                  { color: isLight ? themeColors.text.secondary : '#9E9EB2' },
                ]}
              >
                Get notified about what matters to you.
              </Text>
            </View>

            {/* Right 3D Bell Illustration */}
            <View style={styles.heroBellContainer}>
              <View style={styles.heroGlowOrb} />
              <NotificationBellIllustration height={92} width={92} />
            </View>
          </View>
        </LinearGradient>

        {/* ═════════════════════════════════════════════════════════════════════ */}
        {/* ── 1. ESSENTIAL NOTIFICATIONS ── */}
        {/* ═════════════════════════════════════════════════════════════════════ */}
        <View style={styles.sectionHeaderRow}>
          <View style={styles.sectionAccentBar} />
          <Text
            style={[styles.sectionTitle, { color: isLight ? themeColors.text.primary : '#FFFFFF' }]}
          >
            Essential Notifications
          </Text>
        </View>
        <Text
          style={[
            styles.sectionSubtitle,
            { color: isLight ? themeColors.text.secondary : '#7E7E94' },
          ]}
        >
          Important updates about your account and activity.
        </Text>

        <View
          style={[
            styles.groupedCard,
            {
              backgroundColor: isLight ? themeColors.bg.surface : '#0C0A16',
              borderColor: isLight ? themeColors.border.subtle : 'rgba(255, 255, 255, 0.06)',
            },
          ]}
        >
          {/* Row 1: Account Updates */}
          <View style={styles.toggleRow}>
            <View
              style={[
                styles.iconContainer,
                {
                  backgroundColor: isLight ? 'rgba(139, 60, 247, 0.1)' : 'rgba(139, 60, 247, 0.16)',
                },
              ]}
            >
              <User color="#C084FC" size={20} />
            </View>
            <View style={styles.toggleTextContainer}>
              <Text
                style={[
                  styles.toggleTitle,
                  { color: isLight ? themeColors.text.primary : '#FFFFFF' },
                ]}
              >
                Account Updates
              </Text>
              <Text
                style={[
                  styles.toggleDescription,
                  { color: isLight ? themeColors.text.secondary : '#7E7E94' },
                ]}
              >
                Login alerts, security updates and important account information.
              </Text>
            </View>
            <Switch
              disabled={isUpdatingNotifications}
              thumbColor="#FFFFFF"
              trackColor={{ false: isLight ? '#E2E8F0' : '#27273A', true: '#8B5CF6' }}
              value={Boolean(prefs.daily_briefing ?? true)}
              onValueChange={() =>
                handleToggle('daily_briefing', Boolean(prefs.daily_briefing ?? true))
              }
            />
          </View>

          <View
            style={[
              styles.rowDivider,
              {
                backgroundColor: isLight ? themeColors.border.subtle : 'rgba(255, 255, 255, 0.04)',
              },
            ]}
          />

          {/* Row 2: Payments & Subscriptions */}
          <View style={styles.toggleRow}>
            <View
              style={[
                styles.iconContainer,
                {
                  backgroundColor: isLight ? 'rgba(139, 60, 247, 0.1)' : 'rgba(139, 60, 247, 0.16)',
                },
              ]}
            >
              <CreditCard color="#C084FC" size={20} />
            </View>
            <View style={styles.toggleTextContainer}>
              <Text
                style={[
                  styles.toggleTitle,
                  { color: isLight ? themeColors.text.primary : '#FFFFFF' },
                ]}
              >
                Payments & Subscriptions
              </Text>
              <Text
                style={[
                  styles.toggleDescription,
                  { color: isLight ? themeColors.text.secondary : '#7E7E94' },
                ]}
              >
                Payment confirmations, subscription updates and billing alerts.
              </Text>
            </View>
            <Switch
              disabled={isUpdatingNotifications}
              thumbColor="#FFFFFF"
              trackColor={{ false: isLight ? '#E2E8F0' : '#27273A', true: '#8B5CF6' }}
              value={Boolean(prefs.daily_chest ?? true)}
              onValueChange={() => handleToggle('daily_chest', Boolean(prefs.daily_chest ?? true))}
            />
          </View>

          <View
            style={[
              styles.rowDivider,
              {
                backgroundColor: isLight ? themeColors.border.subtle : 'rgba(255, 255, 255, 0.04)',
              },
            ]}
          />

          {/* Row 3: Important Announcements */}
          <View style={styles.toggleRow}>
            <View
              style={[
                styles.iconContainer,
                {
                  backgroundColor: isLight ? 'rgba(139, 60, 247, 0.1)' : 'rgba(139, 60, 247, 0.16)',
                },
              ]}
            >
              <Megaphone color="#C084FC" size={20} />
            </View>
            <View style={styles.toggleTextContainer}>
              <Text
                style={[
                  styles.toggleTitle,
                  { color: isLight ? themeColors.text.primary : '#FFFFFF' },
                ]}
              >
                Important Announcements
              </Text>
              <Text
                style={[
                  styles.toggleDescription,
                  { color: isLight ? themeColors.text.secondary : '#7E7E94' },
                ]}
              >
                New features, maintenance updates and official announcements.
              </Text>
            </View>
            <Switch
              disabled={isUpdatingNotifications}
              thumbColor="#FFFFFF"
              trackColor={{ false: isLight ? '#E2E8F0' : '#27273A', true: '#8B5CF6' }}
              value={Boolean(prefs.streak_risk ?? true)}
              onValueChange={() => handleToggle('streak_risk', Boolean(prefs.streak_risk ?? true))}
            />
          </View>
        </View>

        {/* ═════════════════════════════════════════════════════════════════════ */}
        {/* ── 2. GAMEPLAY & SOCIAL ── */}
        {/* ═════════════════════════════════════════════════════════════════════ */}
        <View style={styles.sectionHeaderRow}>
          <View style={styles.sectionAccentBar} />
          <Text
            style={[styles.sectionTitle, { color: isLight ? themeColors.text.primary : '#FFFFFF' }]}
          >
            Gameplay & Social
          </Text>
        </View>
        <Text
          style={[
            styles.sectionSubtitle,
            { color: isLight ? themeColors.text.secondary : '#7E7E94' },
          ]}
        >
          Get notified about your progress and community activity.
        </Text>

        <View
          style={[
            styles.groupedCard,
            {
              backgroundColor: isLight ? themeColors.bg.surface : '#0C0A16',
              borderColor: isLight ? themeColors.border.subtle : 'rgba(255, 255, 255, 0.06)',
            },
          ]}
        >
          {/* Row 1: Achievements & Progress */}
          <View style={styles.toggleRow}>
            <View
              style={[
                styles.iconContainer,
                {
                  backgroundColor: isLight ? 'rgba(139, 60, 247, 0.1)' : 'rgba(139, 60, 247, 0.16)',
                },
              ]}
            >
              <Trophy color="#C084FC" size={20} />
            </View>
            <View style={styles.toggleTextContainer}>
              <Text
                style={[
                  styles.toggleTitle,
                  { color: isLight ? themeColors.text.primary : '#FFFFFF' },
                ]}
              >
                Achievements & Progress
              </Text>
              <Text
                style={[
                  styles.toggleDescription,
                  { color: isLight ? themeColors.text.secondary : '#7E7E94' },
                ]}
              >
                Level ups, achievements and milestones.
              </Text>
            </View>
            <Switch
              disabled={isUpdatingNotifications}
              thumbColor="#FFFFFF"
              trackColor={{ false: isLight ? '#E2E8F0' : '#27273A', true: '#8B5CF6' }}
              value={Boolean(prefs.boss_ending ?? true)}
              onValueChange={() => handleToggle('boss_ending', Boolean(prefs.boss_ending ?? true))}
            />
          </View>

          <View
            style={[
              styles.rowDivider,
              {
                backgroundColor: isLight ? themeColors.border.subtle : 'rgba(255, 255, 255, 0.04)',
              },
            ]}
          />

          {/* Row 2: Social Activity */}
          <View style={styles.toggleRow}>
            <View
              style={[
                styles.iconContainer,
                {
                  backgroundColor: isLight ? 'rgba(139, 60, 247, 0.1)' : 'rgba(139, 60, 247, 0.16)',
                },
              ]}
            >
              <Users color="#C084FC" size={20} />
            </View>
            <View style={styles.toggleTextContainer}>
              <Text
                style={[
                  styles.toggleTitle,
                  { color: isLight ? themeColors.text.primary : '#FFFFFF' },
                ]}
              >
                Social Activity
              </Text>
              <Text
                style={[
                  styles.toggleDescription,
                  { color: isLight ? themeColors.text.secondary : '#7E7E94' },
                ]}
              >
                Likes, comments and friend activity.
              </Text>
            </View>
            <Switch
              disabled={isUpdatingNotifications}
              thumbColor="#FFFFFF"
              trackColor={{ false: isLight ? '#E2E8F0' : '#27273A', true: '#8B5CF6' }}
              value={Boolean(prefs.social_interactions ?? false)}
              onValueChange={() =>
                handleToggle('social_interactions', Boolean(prefs.social_interactions ?? false))
              }
            />
          </View>

          <View
            style={[
              styles.rowDivider,
              {
                backgroundColor: isLight ? themeColors.border.subtle : 'rgba(255, 255, 255, 0.04)',
              },
            ]}
          />

          {/* Row 3: Challenges & Competitions */}
          <View style={styles.toggleRow}>
            <View
              style={[
                styles.iconContainer,
                {
                  backgroundColor: isLight ? 'rgba(139, 60, 247, 0.1)' : 'rgba(139, 60, 247, 0.16)',
                },
              ]}
            >
              <Swords color="#C084FC" size={20} />
            </View>
            <View style={styles.toggleTextContainer}>
              <Text
                style={[
                  styles.toggleTitle,
                  { color: isLight ? themeColors.text.primary : '#FFFFFF' },
                ]}
              >
                Challenges & Competitions
              </Text>
              <Text
                style={[
                  styles.toggleDescription,
                  { color: isLight ? themeColors.text.secondary : '#7E7E94' },
                ]}
              >
                Rival activity, leaderboards and events.
              </Text>
            </View>
            <Switch
              disabled={isUpdatingNotifications}
              thumbColor="#FFFFFF"
              trackColor={{ false: isLight ? '#E2E8F0' : '#27273A', true: '#8B5CF6' }}
              value={Boolean(prefs.rival_updates ?? true)}
              onValueChange={() =>
                handleToggle('rival_updates', Boolean(prefs.rival_updates ?? true))
              }
            />
          </View>
        </View>

        {/* ═════════════════════════════════════════════════════════════════════ */}
        {/* ── 3. QUIET HOURS ── */}
        {/* ═════════════════════════════════════════════════════════════════════ */}
        <View style={styles.sectionHeaderRow}>
          <View style={styles.sectionAccentBar} />
          <Text
            style={[styles.sectionTitle, { color: isLight ? themeColors.text.primary : '#FFFFFF' }]}
          >
            Quiet Hours
          </Text>
        </View>
        <Text
          style={[
            styles.sectionSubtitle,
            { color: isLight ? themeColors.text.secondary : '#7E7E94' },
          ]}
        >
          Pause notifications when you need to focus.
        </Text>

        <TouchableOpacity
          activeOpacity={0.8}
          style={[
            styles.quietCard,
            {
              backgroundColor: isLight ? themeColors.bg.surface : '#0C0A16',
              borderColor: isLight ? themeColors.border.subtle : 'rgba(255, 255, 255, 0.06)',
            },
          ]}
          onPress={() => setDndModalVisible(true)}
        >
          <View
            style={[
              styles.iconContainer,
              { backgroundColor: isLight ? 'rgba(139, 60, 247, 0.1)' : 'rgba(139, 60, 247, 0.16)' },
            ]}
          >
            <Moon color="#C084FC" size={20} />
          </View>
          <View style={styles.toggleTextContainer}>
            <Text
              style={[
                styles.toggleTitle,
                { color: isLight ? themeColors.text.primary : '#FFFFFF' },
              ]}
            >
              Do Not Disturb
            </Text>
            <Text
              style={[
                styles.toggleDescription,
                { color: isLight ? themeColors.text.secondary : '#7E7E94' },
              ]}
            >
              Silence all notifications during a set time.
            </Text>
          </View>
          <View style={styles.quietStatusContainer}>
            <Text
              style={[
                styles.quietStatusText,
                { color: isLight ? themeColors.text.secondary : '#9E9EB2' },
              ]}
            >
              {dndDisplayText}
            </Text>
            <ChevronRight color={isLight ? themeColors.text.muted : '#4A4A60'} size={18} />
          </View>
        </TouchableOpacity>

        {/* ═════════════════════════════════════════════════════════════════════ */}
        {/* ── 4. NOTIFICATION PREFERENCES CARD ── */}
        {/* ═════════════════════════════════════════════ */}
        <TouchableOpacity
          activeOpacity={0.85}
          style={styles.prefCardWrapper}
          onPress={() => {
            Alert.alert(
              'System Notification Settings',
              'Open device settings to manage banner styles, sounds, lock-screen alerts, and notification badge preferences.',
              [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Open Settings', onPress: () => Linking.openSettings() },
              ],
            );
          }}
        >
          <LinearGradient
            colors={
              isLight
                ? (['#FAF5FF', '#F3E8FF'] as const)
                : (['#181032', '#100B24', '#090716'] as const)
            }
            end={{ x: 1, y: 1 }}
            start={{ x: 0, y: 0 }}
            style={[
              styles.prefCard,
              { borderColor: isLight ? 'rgba(147, 95, 248, 0.25)' : 'rgba(147, 95, 248, 0.35)' },
            ]}
          >
            <View
              style={[
                styles.prefIconContainer,
                {
                  backgroundColor: isLight
                    ? 'rgba(139, 60, 247, 0.12)'
                    : 'rgba(139, 60, 247, 0.22)',
                },
              ]}
            >
              <Settings color="#C084FC" size={20} />
            </View>
            <View style={styles.prefTextContainer}>
              <Text style={[styles.prefTitle, { color: isLight ? '#7C3AED' : '#C084FC' }]}>
                Notification Preferences
              </Text>
              <Text
                style={[
                  styles.prefSubtitle,
                  { color: isLight ? themeColors.text.secondary : '#9E9EB2' },
                ]}
              >
                Customise your notification experience.
              </Text>
            </View>
            <ChevronRight color="#A855F7" size={20} />
          </LinearGradient>
        </TouchableOpacity>

        {/* ── Footer ── */}
        <View style={styles.footerContainer}>
          <Lock
            color={isLight ? themeColors.text.muted : '#606078'}
            size={13}
            style={{ marginRight: 6 }}
          />
          <Text
            style={[styles.footerText, { color: isLight ? themeColors.text.muted : '#606078' }]}
          >
            Your preferences are saved automatically.
          </Text>
        </View>
      </ScrollView>

      {/* ═════════════════════════════════════════════════════════════════════ */}
      {/* ── QUIET HOURS / DND SCHEDULE MODAL ── */}
      {/* ═════════════════════════════════════════════════════════════════════ */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={dndModalVisible}
        onRequestClose={() => setDndModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalSheet,
              {
                paddingBottom: Math.max(insets.bottom, 20) + 16,
                backgroundColor: isLight ? themeColors.bg.surface : '#0E0B1A',
                borderColor: isLight ? themeColors.border.subtle : 'rgba(147, 95, 248, 0.3)',
              },
            ]}
          >
            <View
              style={[
                styles.modalHeader,
                {
                  borderBottomColor: isLight
                    ? themeColors.border.subtle
                    : 'rgba(255, 255, 255, 0.06)',
                },
              ]}
            >
              <Text
                style={[
                  styles.modalTitle,
                  { color: isLight ? themeColors.text.primary : '#FFFFFF' },
                ]}
              >
                Do Not Disturb Schedule
              </Text>
              <TouchableOpacity onPress={() => setDndModalVisible(false)}>
                <X color={isLight ? themeColors.text.primary : '#9E9EB2'} size={22} />
              </TouchableOpacity>
            </View>

            {/* DND Master Toggle */}
            <View
              style={[
                styles.modalToggleRow,
                {
                  backgroundColor: isLight ? themeColors.bg.elevated : '#16112A',
                  borderColor: isLight ? 'rgba(139, 60, 247, 0.2)' : 'rgba(139, 60, 247, 0.25)',
                },
              ]}
            >
              <View style={{ flex: 1 }}>
                <Text
                  style={[
                    styles.modalToggleTitle,
                    { color: isLight ? themeColors.text.primary : '#FFFFFF' },
                  ]}
                >
                  Enable Quiet Hours
                </Text>
                <Text
                  style={[
                    styles.modalToggleDesc,
                    { color: isLight ? themeColors.text.secondary : '#9E9EB2' },
                  ]}
                >
                  Mute all game and social notifications during scheduled hours.
                </Text>
              </View>
              <Switch
                thumbColor="#FFFFFF"
                trackColor={{ false: isLight ? '#E2E8F0' : '#27273A', true: '#8B5CF6' }}
                value={dndEnabled}
                onValueChange={handleToggleDnd}
              />
            </View>

            <Text
              style={[
                styles.presetSectionTitle,
                { color: isLight ? themeColors.text.secondary : '#7E7E94' },
              ]}
            >
              Select Time Window:
            </Text>

            {/* Presets List */}
            {DND_PRESETS.map((preset, index) => {
              const isSelected =
                dndEnabled && quietStart === preset.start && quietEnd === preset.end;

              return (
                <TouchableOpacity
                  key={index}
                  activeOpacity={0.8}
                  style={[
                    styles.presetCard,
                    {
                      backgroundColor: isLight ? themeColors.bg.base : '#120E22',
                      borderColor: isLight
                        ? themeColors.border.subtle
                        : 'rgba(255, 255, 255, 0.06)',
                    },
                    isSelected && styles.presetCardActive,
                  ]}
                  onPress={() => handleSelectPreset(preset)}
                >
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[
                        styles.presetLabel,
                        { color: isLight ? themeColors.text.primary : '#E2E8F0' },
                        isSelected && styles.presetLabelActive,
                      ]}
                    >
                      {preset.label}
                    </Text>
                  </View>
                  {isSelected && <Check color="#A855F7" size={18} />}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#03030A',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 14,
    backgroundColor: '#03030A',
  },
  backBtn: {
    padding: 6,
    marginLeft: -4,
  },
  headerTitle: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 18,
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  headerSpacer: {
    width: 32,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 6,
  },
  warningBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(234, 179, 8, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(234, 179, 8, 0.3)',
    borderRadius: 14,
    padding: 12,
    marginBottom: 14,
  },
  warningTitle: {
    color: '#EAB308',
    fontFamily: fontFamily.inter.bold,
    fontSize: 13.5,
    marginBottom: 2,
  },
  warningText: {
    color: 'rgba(234, 179, 8, 0.85)',
    fontFamily: fontFamily.inter.regular,
    fontSize: 11.5,
    lineHeight: 16,
  },

  // ── Hero Card ──
  heroCard: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(147, 95, 248, 0.35)',
    padding: 18,
    marginBottom: 20,
  },
  heroContentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroTextContainer: {
    flex: 1,
    paddingRight: 6,
  },
  brandTag: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 11,
    color: '#A855F7',
    letterSpacing: 1.8,
    marginBottom: 4,
    textTransform: 'uppercase',
  },
  heroTitle: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 24,
    color: '#FFFFFF',
    lineHeight: 30,
    marginBottom: 4,
  },
  heroTitleAccent: {
    color: '#C084FC',
  },
  heroSubtitle: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 12,
    color: '#9E9EB2',
    lineHeight: 17,
  },
  heroBellContainer: {
    width: 95,
    height: 95,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  heroGlowOrb: {
    position: 'absolute',
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(168, 85, 247, 0.2)',
  },

  // ── Section Headers ──
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 3,
  },
  sectionAccentBar: {
    width: 3.5,
    height: 16,
    backgroundColor: '#8B3CF7',
    borderRadius: 2,
    marginRight: 8,
  },
  sectionTitle: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 16.5,
    color: '#FFFFFF',
    letterSpacing: 0.2,
  },
  sectionSubtitle: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 12,
    color: '#7E7E94',
    marginBottom: 10,
  },

  // ── Grouped Cards ──
  groupedCard: {
    backgroundColor: '#0C0A16',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    paddingVertical: 4,
    paddingHorizontal: 12,
    marginBottom: 20,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
  },
  iconContainer: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: 'rgba(139, 60, 247, 0.16)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  toggleTextContainer: {
    flex: 1,
    paddingRight: 12,
  },
  toggleTitle: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 13.5,
    color: '#FFFFFF',
    marginBottom: 2,
  },
  toggleDescription: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 11,
    color: '#7E7E94',
    lineHeight: 15,
  },
  rowDivider: {
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },

  // ── Quiet Hours Card ──
  quietCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0C0A16',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    paddingVertical: 12,
    paddingHorizontal: 12,
    marginBottom: 20,
  },
  quietStatusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  quietStatusText: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 12,
    color: '#9E9EB2',
  },

  // ── Notification Preferences Card ──
  prefCardWrapper: {
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 20,
  },
  prefCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(147, 95, 248, 0.35)',
  },
  prefIconContainer: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: 'rgba(139, 60, 247, 0.22)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  prefTextContainer: {
    flex: 1,
  },
  prefTitle: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 14,
    color: '#C084FC',
    marginBottom: 2,
  },
  prefSubtitle: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 11.5,
    color: '#9E9EB2',
  },

  // ── Footer ──
  footerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
    marginBottom: 16,
  },
  footerText: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 11,
    color: '#606078',
  },

  // ── Modal Styles ──
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#0E0B1A',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(147, 95, 248, 0.3)',
    paddingHorizontal: 20,
    paddingTop: 18,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.06)',
  },
  modalTitle: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 16,
    color: '#FFFFFF',
  },
  modalToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#16112A',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(139, 60, 247, 0.25)',
    padding: 14,
    marginBottom: 18,
  },
  modalToggleTitle: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 14,
    color: '#FFFFFF',
    marginBottom: 2,
  },
  modalToggleDesc: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 11.5,
    color: '#9E9EB2',
    lineHeight: 16,
  },
  presetSectionTitle: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 12,
    color: '#7E7E94',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 10,
  },
  presetCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#120E22',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginBottom: 8,
  },
  presetCardActive: {
    backgroundColor: 'rgba(139, 60, 247, 0.15)',
    borderColor: '#8B3CF7',
  },
  presetLabel: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 13,
    color: '#E2E8F0',
  },
  presetLabelActive: {
    color: '#C084FC',
    fontFamily: fontFamily.inter.bold,
  },
});
