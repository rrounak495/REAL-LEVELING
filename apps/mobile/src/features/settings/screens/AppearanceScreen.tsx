/**
 * src/features/settings/screens/AppearanceScreen.tsx
 *
 * Pixel-accurate Appearance Screen matching official product design reference.
 * Supports dynamic Dark Mode, Light Mode, and System Theme switching with live preview.
 *
 * Features:
 * - Fullscreen layout with hidden system status bar
 * - Custom header with back button and centered "Appearance" title
 * - Hero card with REAL LEVELING tag, "Make It Yours", and 3D Artist Palette vector illustration
 * - Theme Mode Section with 3 interactive cards (Light, Dark, System) & mini phone mockup previews
 * - Active checkmark badge and glowing purple border on selected theme
 * - Auto-switch toggle row (switch based on time of day)
 * - App Display Section with Accent Color, App Icons, and Text Size modal selectors
 * - "A more personal experience" special info card
 * - Bottom floating Mode Badge ("Dark Mode: Stylish. Immersive. Focused." / "Light Mode: Clean. Fresh. Energizing.")
 * - Real app-wide theme switching, MMKV local persistence, and Supabase cloud sync
 */
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  Modal,
  StatusBar as RNStatusBar,
  useColorScheme as useDeviceColorScheme,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import {
  ArrowLeft,
  Sun,
  Moon,
  Clock,
  Tv,
  Palette,
  LayoutGrid,
  Sparkles,
  ChevronRight,
  Check,
  X,
} from 'lucide-react-native';
import { useColorScheme } from 'nativewind';
import { AppearancePaletteIllustration } from '../components/AppearancePaletteIllustration';
import { useSettingsStore, type TextSizeType } from '@/store/settings.store';
import { useSettingsQueries } from '@/hooks/useSettingsQueries';
import { fontFamily } from '@/theme';

// Accent Color options
const ACCENT_COLORS = [
  { id: '#8B3CF7', name: 'Neon Purple (Default)', hex: '#8B3CF7' },
  { id: '#3B5BF6', name: 'Cyber Blue', hex: '#3B5BF6' },
  { id: '#00FF88', name: 'Emerald Green', hex: '#00FF88' },
  { id: '#FFD700', name: 'Solar Gold', hex: '#FFD700' },
  { id: '#FF4444', name: 'Crimson Sovereign', hex: '#FF4444' },
];

// App Icon options
const APP_ICONS = [
  { id: 'default', name: 'Default Leveler Dark', description: 'Classic shadow leveler icon' },
  { id: 'neon', name: 'Neon Sovereign', description: 'Vibrant neon purple crest' },
  { id: 'minimal', name: 'Minimal Void', description: 'Sleek monochrome badge' },
  { id: 'gold', name: 'Ascended Gold', description: 'Rank S mythical crest' },
];

// Text Size options
const TEXT_SIZES: { id: TextSizeType; name: string; description: string }[] = [
  { id: 'small', name: 'Small', description: 'Compact text for maximum screen data' },
  { id: 'medium', name: 'Medium (Default)', description: 'Standard balanced typography' },
  { id: 'large', name: 'Large', description: 'Enhanced readability and comfort' },
];

export function AppearanceScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const deviceColorScheme = useDeviceColorScheme();
  const { setColorScheme } = useColorScheme();

  const {
    theme,
    setTheme,
    autoSwitch,
    setAutoSwitch,
    accentColor,
    setAccentColor,
    appIcon,
    setAppIcon,
    textSize,
    setTextSize,
  } = useSettingsStore();

  const { updateUserSettings } = useSettingsQueries();

  // Modals state
  const [accentModalVisible, setAccentModalVisible] = useState(false);
  const [iconModalVisible, setIconModalVisible] = useState(false);
  const [textSizeModalVisible, setTextSizeModalVisible] = useState(false);

  // Hide system status bar for fullscreen immersion
  useEffect(() => {
    RNStatusBar.setHidden(true, 'fade');
    return () => {
      RNStatusBar.setHidden(false, 'fade');
    };
  }, []);

  // Determine active visual theme (resolve 'system')
  const resolvedTheme =
    theme === 'system' ? (deviceColorScheme === 'light' ? 'light' : 'dark') : theme;
  const isLight = resolvedTheme === 'light';

  // Dynamic Theme Colors
  const colors = {
    bg: isLight ? '#F8FAFC' : '#060713',
    cardBg: isLight ? '#FFFFFF' : '#0E0E1C',
    cardBorder: isLight ? 'rgba(226, 232, 240, 0.9)' : 'rgba(255, 255, 255, 0.08)',
    heroGradient: isLight ? (['#F3E8FF', '#FAF5FF'] as const) : (['#180A33', '#0F0620'] as const),
    heroBorder: isLight ? 'rgba(168, 85, 247, 0.25)' : 'rgba(168, 85, 247, 0.35)',
    textPrimary: isLight ? '#0F172A' : '#F4F4FF',
    textSecondary: isLight ? '#475569' : '#9CA3C8',
    textMuted: isLight ? '#64748B' : '#6B7280',
    purpleAccent: '#8B5CF6',
    purpleLight: '#C084FC',
    iconContainerBg: isLight ? 'rgba(139, 92, 246, 0.12)' : 'rgba(139, 92, 246, 0.18)',
    activeCardBorder: '#8B5CF6',
    inactiveCardBorder: isLight ? 'rgba(226, 232, 240, 0.9)' : 'rgba(255, 255, 255, 0.08)',
    pillBg: isLight ? '#F3E8FF' : '#0E0B1A',
    pillBorder: isLight ? 'rgba(139, 92, 246, 0.3)' : 'rgba(139, 92, 246, 0.45)',
    modalOverlay: 'rgba(0, 0, 0, 0.75)',
    modalBg: isLight ? '#FFFFFF' : '#121124',
  };

  // Handle Theme Selection
  const handleSelectTheme = (newTheme: 'light' | 'dark' | 'system') => {
    setTheme(newTheme);
    setColorScheme(newTheme);
    // Background cloud sync
    updateUserSettings({ theme_preference: newTheme }).catch((err) => {
      console.warn('[AppearanceScreen] Cloud sync error:', err);
    });
  };

  const _currentAccentName = ACCENT_COLORS.find((c) => c.id === accentColor)?.name || 'Neon Purple';
  const _currentIconName = APP_ICONS.find((i) => i.id === appIcon)?.name || 'Default Leveler Dark';
  const currentTextSizeLabel = textSize.charAt(0).toUpperCase() + textSize.slice(1);

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      {/* ── TOP HEADER ──────────────────────────────────────────────────────── */}
      <View
        style={[
          styles.header,
          {
            paddingTop: insets.top > 0 ? insets.top + 8 : 16,
            borderBottomColor: colors.cardBorder,
          },
        ]}
      >
        <TouchableOpacity
          accessibilityLabel="Go back"
          activeOpacity={0.7}
          style={[styles.backButton, { backgroundColor: colors.iconContainerBg }]}
          onPress={() => router.back()}
        >
          <ArrowLeft color={colors.textPrimary} size={20} />
        </TouchableOpacity>

        <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>Appearance</Text>

        {/* Empty placeholder for balance */}
        <View style={styles.headerRightPlaceholder} />
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: insets.bottom > 0 ? insets.bottom + 40 : 40 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* ── HERO CARD ─────────────────────────────────────────────────────── */}
        <LinearGradient
          colors={colors.heroGradient}
          end={{ x: 1, y: 1 }}
          start={{ x: 0, y: 0 }}
          style={[styles.heroCard, { borderColor: colors.heroBorder }]}
        >
          <View style={styles.heroLeft}>
            <Text style={styles.brandTag}>REAL LEVELING</Text>
            <Text style={[styles.heroHeading, { color: colors.textPrimary }]}>
              Make It <Text style={{ color: colors.purpleAccent }}>Yours</Text>
            </Text>
            <Text style={[styles.heroSubtitle, { color: colors.textSecondary }]}>
              Choose a look that feels right for you.
            </Text>
          </View>

          <View style={styles.heroIllustrationWrapper}>
            <AppearancePaletteIllustration height={100} isLight={isLight} width={100} />
          </View>
        </LinearGradient>

        {/* ── THEME MODE SECTION ────────────────────────────────────────────── */}
        <View style={styles.sectionHeader}>
          <Sun color={colors.purpleAccent} size={18} />
          <View style={styles.sectionHeaderTextWrapper}>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Theme Mode</Text>
            <Text style={[styles.sectionSubtitle, { color: colors.textMuted }]}>
              Choose how the app looks on your device.
            </Text>
          </View>
        </View>

        {/* 3 Theme Selection Cards */}
        <View style={styles.themeCardsRow}>
          {/* 1. Light Card */}
          <TouchableOpacity
            activeOpacity={0.8}
            style={[
              styles.themeCard,
              {
                backgroundColor: colors.cardBg,
                borderColor:
                  theme === 'light' ? colors.activeCardBorder : colors.inactiveCardBorder,
                borderWidth: theme === 'light' ? 2 : 1,
              },
            ]}
            onPress={() => handleSelectTheme('light')}
          >
            {theme === 'light' && (
              <View style={styles.checkBadge}>
                <Check color="#FFFFFF" size={10} />
              </View>
            )}

            <View style={styles.themeCardIconRow}>
              <Sun color={isLight ? '#F59E0B' : '#DDD6FE'} size={18} />
            </View>

            {/* Mini Phone Mockup (Light) */}
            <View style={[styles.mockupPhone, styles.mockupPhoneLight]}>
              <View style={styles.mockupHeaderLight} />
              <View style={styles.mockupContentLight} />
              <View style={styles.mockupBottomBarLight} />
            </View>

            <Text
              style={[
                styles.themeCardTitle,
                { color: theme === 'light' ? colors.purpleAccent : colors.textPrimary },
              ]}
            >
              Light
            </Text>
            <Text style={[styles.themeCardDesc, { color: colors.textMuted }]}>
              Clean and bright for daytime.
            </Text>
          </TouchableOpacity>

          {/* 2. Dark Card */}
          <TouchableOpacity
            activeOpacity={0.8}
            style={[
              styles.themeCard,
              {
                backgroundColor: colors.cardBg,
                borderColor: theme === 'dark' ? colors.activeCardBorder : colors.inactiveCardBorder,
                borderWidth: theme === 'dark' ? 2 : 1,
              },
            ]}
            onPress={() => handleSelectTheme('dark')}
          >
            {theme === 'dark' && (
              <View style={styles.checkBadge}>
                <Check color="#FFFFFF" size={10} />
              </View>
            )}

            <View style={styles.themeCardIconRow}>
              <Moon color="#DDD6FE" size={18} />
            </View>

            {/* Mini Phone Mockup (Dark) */}
            <View style={[styles.mockupPhone, styles.mockupPhoneDark]}>
              <View style={styles.mockupHeaderDark} />
              <View style={styles.mockupContentDark} />
              <View style={styles.mockupBottomBarDark} />
            </View>

            <Text
              style={[
                styles.themeCardTitle,
                { color: theme === 'dark' ? colors.purpleAccent : colors.textPrimary },
              ]}
            >
              Dark
            </Text>
            <Text style={[styles.themeCardDesc, { color: colors.textMuted }]}>
              Easy on the eyes for nighttime.
            </Text>
          </TouchableOpacity>

          {/* 3. System Card */}
          <TouchableOpacity
            activeOpacity={0.8}
            style={[
              styles.themeCard,
              {
                backgroundColor: colors.cardBg,
                borderColor:
                  theme === 'system' ? colors.activeCardBorder : colors.inactiveCardBorder,
                borderWidth: theme === 'system' ? 2 : 1,
              },
            ]}
            onPress={() => handleSelectTheme('system')}
          >
            {theme === 'system' && (
              <View style={styles.checkBadge}>
                <Check color="#FFFFFF" size={10} />
              </View>
            )}

            <View style={styles.themeCardIconRow}>
              <Sun color="#F59E0B" size={14} style={{ marginRight: 2 }} />
              <Moon color="#DDD6FE" size={14} />
            </View>

            {/* Mini Phone Mockup (System Split) */}
            <View style={[styles.mockupPhone, styles.mockupPhoneSplit]}>
              {/* Left Light Half */}
              <View style={styles.mockupSplitLeft}>
                <View style={styles.mockupHeaderLightHalf} />
                <View style={styles.mockupContentLightHalf} />
                <View style={styles.mockupBottomBarSplitLeft} />
              </View>
              {/* Right Dark Half */}
              <View style={styles.mockupSplitRight}>
                <View style={styles.mockupHeaderDarkHalf} />
                <View style={styles.mockupContentDarkHalf} />
                <View style={styles.mockupBottomBarSplitRight} />
              </View>
            </View>

            <Text
              style={[
                styles.themeCardTitle,
                { color: theme === 'system' ? colors.purpleAccent : colors.textPrimary },
              ]}
            >
              System
            </Text>
            <Text style={[styles.themeCardDesc, { color: colors.textMuted }]}>
              Matches your device settings.
            </Text>
          </TouchableOpacity>
        </View>

        {/* ── AUTO-SWITCH ROW ───────────────────────────────────────────────── */}
        <View
          style={[
            styles.settingRowCard,
            { backgroundColor: colors.cardBg, borderColor: colors.cardBorder },
          ]}
        >
          <View style={[styles.rowIconContainer, { backgroundColor: colors.iconContainerBg }]}>
            <Clock color={colors.purpleAccent} size={20} />
          </View>
          <View style={styles.rowTextContainer}>
            <Text style={[styles.rowTitle, { color: colors.textPrimary }]}>Auto-switch</Text>
            <Text style={[styles.rowSubtitle, { color: colors.textMuted }]}>
              Automatically switch themes based on time of day.
            </Text>
          </View>
          <Switch
            thumbColor="#FFFFFF"
            trackColor={{ false: isLight ? '#CBD5E1' : '#1E1E38', true: colors.purpleAccent }}
            value={autoSwitch}
            onValueChange={setAutoSwitch}
          />
        </View>

        {/* ── APP DISPLAY SECTION ───────────────────────────────────────────── */}
        <View style={[styles.sectionHeader, { marginTop: 24 }]}>
          <Tv color={colors.purpleAccent} size={18} />
          <View style={styles.sectionHeaderTextWrapper}>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>App Display</Text>
            <Text style={[styles.sectionSubtitle, { color: colors.textMuted }]}>
              Fine-tune your visual experience.
            </Text>
          </View>
        </View>

        {/* App Display Action Rows */}
        <View
          style={[
            styles.actionRowsContainer,
            { backgroundColor: colors.cardBg, borderColor: colors.cardBorder },
          ]}
        >
          {/* Row 1: Accent Color */}
          <TouchableOpacity
            activeOpacity={0.7}
            style={[styles.actionRow, { borderBottomColor: colors.cardBorder }]}
            onPress={() => setAccentModalVisible(true)}
          >
            <View style={[styles.rowIconContainer, { backgroundColor: colors.iconContainerBg }]}>
              <Palette color={colors.purpleAccent} size={20} />
            </View>
            <View style={styles.rowTextContainer}>
              <Text style={[styles.rowTitle, { color: colors.textPrimary }]}>Accent Color</Text>
              <Text style={[styles.rowSubtitle, { color: colors.textMuted }]}>
                Choose your favorite accent color.
              </Text>
            </View>
            <View style={styles.rowRightBadge}>
              <View
                style={[
                  styles.colorSwatchDot,
                  { backgroundColor: accentColor, borderColor: colors.cardBorder },
                ]}
              />
              <ChevronRight color={colors.textMuted} size={18} />
            </View>
          </TouchableOpacity>

          {/* Row 2: App Icons */}
          <TouchableOpacity
            activeOpacity={0.7}
            style={[styles.actionRow, { borderBottomColor: colors.cardBorder }]}
            onPress={() => setIconModalVisible(true)}
          >
            <View style={[styles.rowIconContainer, { backgroundColor: colors.iconContainerBg }]}>
              <LayoutGrid color={colors.purpleAccent} size={20} />
            </View>
            <View style={styles.rowTextContainer}>
              <Text style={[styles.rowTitle, { color: colors.textPrimary }]}>App Icons</Text>
              <Text style={[styles.rowSubtitle, { color: colors.textMuted }]}>
                Choose your preferred app icon style.
              </Text>
            </View>
            <ChevronRight color={colors.textMuted} size={18} />
          </TouchableOpacity>

          {/* Row 3: Text Size */}
          <TouchableOpacity
            activeOpacity={0.7}
            style={styles.actionRow}
            onPress={() => setTextSizeModalVisible(true)}
          >
            <View style={[styles.rowIconContainer, { backgroundColor: colors.iconContainerBg }]}>
              <Text style={[styles.aaIconText, { color: colors.purpleAccent }]}>Aa</Text>
            </View>
            <View style={styles.rowTextContainer}>
              <Text style={[styles.rowTitle, { color: colors.textPrimary }]}>Text Size</Text>
              <Text style={[styles.rowSubtitle, { color: colors.textMuted }]}>
                Adjust text size for better readability.
              </Text>
            </View>
            <View style={styles.rowRightBadge}>
              <Text style={[styles.rowValueText, { color: colors.textSecondary }]}>
                {currentTextSizeLabel}
              </Text>
              <ChevronRight color={colors.textMuted} size={18} />
            </View>
          </TouchableOpacity>
        </View>

        {/* ── A MORE PERSONAL EXPERIENCE SPECIAL CARD ───────────────────────── */}
        <View
          style={[
            styles.personalCard,
            {
              backgroundColor: isLight ? '#F3E8FF' : '#0F0D24',
              borderColor: isLight ? 'rgba(168, 85, 247, 0.25)' : 'rgba(168, 85, 247, 0.35)',
            },
          ]}
        >
          <View
            style={[
              styles.personalIconContainer,
              { backgroundColor: isLight ? '#E9D5FF' : 'rgba(168, 85, 247, 0.25)' },
            ]}
          >
            <Sparkles color={colors.purpleAccent} size={20} />
          </View>
          <View style={styles.personalTextContainer}>
            <Text style={[styles.personalTitle, { color: colors.textPrimary }]}>
              A more personal experience
            </Text>
            <Text style={[styles.personalDesc, { color: colors.textSecondary }]}>
              Your appearance settings are saved automatically across all your devices.
            </Text>
          </View>
        </View>

        {/* ── BOTTOM FLOATING MODE BADGE ────────────────────────────────────── */}
        <View style={styles.bottomBadgeContainer}>
          <View
            style={[
              styles.bottomBadgePill,
              {
                backgroundColor: colors.pillBg,
                borderColor: colors.pillBorder,
              },
            ]}
          >
            {isLight ? (
              <Sun color={colors.purpleAccent} size={22} style={styles.badgeIcon} />
            ) : (
              <Moon color={colors.purpleLight} size={22} style={styles.badgeIcon} />
            )}
            <View>
              <Text style={[styles.badgeTitle, { color: colors.textPrimary }]}>
                {isLight ? 'Light Mode' : 'Dark Mode'}
              </Text>
              <Text style={[styles.badgeSubtitle, { color: colors.textSecondary }]}>
                {isLight ? 'Clean. Fresh. Energizing.' : 'Stylish. Immersive. Focused.'}
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>

      {/* ── ACCENT COLOR MODAL ──────────────────────────────────────────────── */}
      <Modal
        transparent
        animationType="fade"
        visible={accentModalVisible}
        onRequestClose={() => setAccentModalVisible(false)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: colors.modalOverlay }]}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: colors.modalBg, borderColor: colors.cardBorder },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>
                Select Accent Color
              </Text>
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={() => setAccentModalVisible(false)}
              >
                <X color={colors.textSecondary} size={20} />
              </TouchableOpacity>
            </View>

            {ACCENT_COLORS.map((item) => {
              const isSelected = accentColor === item.id;
              return (
                <TouchableOpacity
                  key={item.id}
                  activeOpacity={0.7}
                  style={[
                    styles.modalOptionRow,
                    isSelected && { backgroundColor: colors.iconContainerBg },
                  ]}
                  onPress={() => {
                    setAccentColor(item.id);
                    setAccentModalVisible(false);
                  }}
                >
                  <View
                    style={[
                      styles.colorSwatchDot,
                      { backgroundColor: item.hex, width: 22, height: 22 },
                    ]}
                  />
                  <Text
                    style={[
                      styles.modalOptionText,
                      { color: isSelected ? colors.purpleAccent : colors.textPrimary },
                    ]}
                  >
                    {item.name}
                  </Text>
                  {isSelected && <Check color={colors.purpleAccent} size={18} />}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </Modal>

      {/* ── APP ICON MODAL ──────────────────────────────────────────────────── */}
      <Modal
        transparent
        animationType="fade"
        visible={iconModalVisible}
        onRequestClose={() => setIconModalVisible(false)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: colors.modalOverlay }]}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: colors.modalBg, borderColor: colors.cardBorder },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>
                Select App Icon
              </Text>
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={() => setIconModalVisible(false)}
              >
                <X color={colors.textSecondary} size={20} />
              </TouchableOpacity>
            </View>

            {APP_ICONS.map((item) => {
              const isSelected = appIcon === item.id;
              return (
                <TouchableOpacity
                  key={item.id}
                  activeOpacity={0.7}
                  style={[
                    styles.modalOptionRow,
                    isSelected && { backgroundColor: colors.iconContainerBg },
                  ]}
                  onPress={() => {
                    setAppIcon(item.id);
                    setIconModalVisible(false);
                  }}
                >
                  <LayoutGrid
                    color={isSelected ? colors.purpleAccent : colors.textSecondary}
                    size={20}
                  />
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text
                      style={[
                        styles.modalOptionText,
                        { color: isSelected ? colors.purpleAccent : colors.textPrimary },
                      ]}
                    >
                      {item.name}
                    </Text>
                    <Text style={[styles.modalOptionSub, { color: colors.textMuted }]}>
                      {item.description}
                    </Text>
                  </View>
                  {isSelected && <Check color={colors.purpleAccent} size={18} />}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </Modal>

      {/* ── TEXT SIZE MODAL ─────────────────────────────────────────────────── */}
      <Modal
        transparent
        animationType="fade"
        visible={textSizeModalVisible}
        onRequestClose={() => setTextSizeModalVisible(false)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: colors.modalOverlay }]}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: colors.modalBg, borderColor: colors.cardBorder },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>
                Adjust Text Size
              </Text>
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={() => setTextSizeModalVisible(false)}
              >
                <X color={colors.textSecondary} size={20} />
              </TouchableOpacity>
            </View>

            {TEXT_SIZES.map((item) => {
              const isSelected = textSize === item.id;
              return (
                <TouchableOpacity
                  key={item.id}
                  activeOpacity={0.7}
                  style={[
                    styles.modalOptionRow,
                    isSelected && { backgroundColor: colors.iconContainerBg },
                  ]}
                  onPress={() => {
                    setTextSize(item.id);
                    setTextSizeModalVisible(false);
                  }}
                >
                  <Text
                    style={[
                      styles.aaIconText,
                      {
                        color: isSelected ? colors.purpleAccent : colors.textSecondary,
                        fontSize: item.id === 'small' ? 14 : item.id === 'large' ? 18 : 16,
                      },
                    ]}
                  >
                    Aa
                  </Text>
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text
                      style={[
                        styles.modalOptionText,
                        { color: isSelected ? colors.purpleAccent : colors.textPrimary },
                      ]}
                    >
                      {item.name}
                    </Text>
                    <Text style={[styles.modalOptionSub, { color: colors.textMuted }]}>
                      {item.description}
                    </Text>
                  </View>
                  {isSelected && <Check color={colors.purpleAccent} size={18} />}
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
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 18,
    textAlign: 'center',
  },
  headerRightPlaceholder: {
    width: 38,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
  },

  // Hero Card
  heroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 18,
    paddingVertical: 18,
    marginBottom: 24,
    overflow: 'hidden',
  },
  heroLeft: {
    flex: 1,
    paddingRight: 8,
  },
  brandTag: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 12,
    color: '#A855F7',
    letterSpacing: 1.2,
    marginBottom: 4,
  },
  heroHeading: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 22,
    lineHeight: 28,
    marginBottom: 6,
  },
  heroSubtitle: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 13,
    lineHeight: 18,
  },
  heroIllustrationWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Section Headers
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
    gap: 8,
  },
  sectionHeaderTextWrapper: {
    flex: 1,
  },
  sectionTitle: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 15,
    marginBottom: 2,
  },
  sectionSubtitle: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 12,
  },

  // Theme Mode 3 Cards Row
  themeCardsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  themeCard: {
    flex: 1,
    borderRadius: 16,
    padding: 12,
    alignItems: 'center',
    position: 'relative',
  },
  checkBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#8B5CF6',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  themeCardIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 22,
    marginBottom: 8,
  },
  themeCardTitle: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 13,
    marginBottom: 4,
    textAlign: 'center',
  },
  themeCardDesc: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 10,
    lineHeight: 14,
    textAlign: 'center',
  },

  // Mini Phone Mockups
  mockupPhone: {
    width: 50,
    height: 64,
    borderRadius: 8,
    borderWidth: 1.5,
    marginBottom: 8,
    overflow: 'hidden',
    padding: 4,
    justifyContent: 'space-between',
  },
  mockupPhoneLight: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
  },
  mockupHeaderLight: {
    width: 28,
    height: 5,
    backgroundColor: '#E2E8F0',
    borderRadius: 2,
  },
  mockupContentLight: {
    width: 36,
    height: 16,
    backgroundColor: '#F1F5F9',
    borderRadius: 3,
    marginTop: 3,
  },
  mockupBottomBarLight: {
    width: 38,
    height: 10,
    backgroundColor: '#8B5CF6',
    borderRadius: 3,
  },

  mockupPhoneDark: {
    backgroundColor: '#0F0E1E',
    borderColor: '#262444',
  },
  mockupHeaderDark: {
    width: 28,
    height: 5,
    backgroundColor: '#262444',
    borderRadius: 2,
  },
  mockupContentDark: {
    width: 36,
    height: 16,
    backgroundColor: '#1E1D33',
    borderRadius: 3,
    marginTop: 3,
  },
  mockupBottomBarDark: {
    width: 38,
    height: 10,
    backgroundColor: '#8B5CF6',
    borderRadius: 3,
  },

  mockupPhoneSplit: {
    flexDirection: 'row',
    padding: 0,
    backgroundColor: '#0F0E1E',
    borderColor: '#334155',
  },
  mockupSplitLeft: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    padding: 3,
    justifyContent: 'space-between',
  },
  mockupHeaderLightHalf: {
    width: 14,
    height: 5,
    backgroundColor: '#E2E8F0',
    borderRadius: 2,
  },
  mockupContentLightHalf: {
    width: 18,
    height: 16,
    backgroundColor: '#F1F5F9',
    borderRadius: 2,
  },
  mockupBottomBarSplitLeft: {
    width: 18,
    height: 10,
    backgroundColor: '#8B5CF6',
    borderTopLeftRadius: 2,
    borderBottomLeftRadius: 2,
  },

  mockupSplitRight: {
    flex: 1,
    backgroundColor: '#0F0E1E',
    padding: 3,
    justifyContent: 'space-between',
  },
  mockupHeaderDarkHalf: {
    width: 14,
    height: 5,
    backgroundColor: '#262444',
    borderRadius: 2,
  },
  mockupContentDarkHalf: {
    width: 18,
    height: 16,
    backgroundColor: '#1E1D33',
    borderRadius: 2,
  },
  mockupBottomBarSplitRight: {
    width: 18,
    height: 10,
    backgroundColor: '#8B5CF6',
    borderTopRightRadius: 2,
    borderBottomRightRadius: 2,
  },

  // Auto-switch Setting Row
  settingRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    marginBottom: 8,
  },
  rowIconContainer: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  rowTextContainer: {
    flex: 1,
    paddingRight: 8,
  },
  rowTitle: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 14,
    marginBottom: 2,
  },
  rowSubtitle: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 12,
    lineHeight: 16,
  },

  // App Display Rows
  actionRowsContainer: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: 16,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowRightBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  colorSwatchDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1.5,
  },
  rowValueText: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 13,
  },
  aaIconText: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 16,
  },

  // Personal Experience Card
  personalCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    marginBottom: 24,
  },
  personalIconContainer: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  personalTextContainer: {
    flex: 1,
  },
  personalTitle: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 14,
    marginBottom: 2,
  },
  personalDesc: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 12,
    lineHeight: 16,
  },

  // Bottom Floating Badge
  bottomBadgeContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
    marginBottom: 12,
  },
  bottomBadgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 30,
    borderWidth: 1,
    shadowColor: '#8B5CF6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 4,
  },
  badgeIcon: {
    marginRight: 12,
  },
  badgeTitle: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 14,
    marginBottom: 1,
  },
  badgeSubtitle: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 11,
  },

  // Modal Styles
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  modalCard: {
    width: '100%',
    borderRadius: 20,
    borderWidth: 1,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 8,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  modalTitle: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 17,
  },
  modalCloseBtn: {
    padding: 4,
  },
  modalOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
    marginBottom: 6,
  },
  modalOptionText: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 14,
    marginLeft: 10,
    flex: 1,
  },
  modalOptionSub: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 11,
    marginTop: 2,
  },
});
