/**
 * src/features/support/screens/HelpSupportScreen.tsx
 *
 * Pixel-accurate Help & Support Screen matching official product design reference.
 * Features:
 * - Fullscreen experience with hidden system status bar
 * - Custom top header with back navigation and centered title
 * - Hero section with REAL LEVELING branding, 3D headphones illustration, and benefit indicators
 * - Interactive "Search for help..." card with live in-app search modal
 * - Quick Help 2x2 grid (Getting Started, Account & Login, Payments & Subscriptions, Features & Usage)
 * - Contact Us section with Support Email, Live Chat (instant ticket/conversation flow), and Office Address
 * - Frequently Asked Questions card with expandable accordion modal
 * - Motivational "Your progress matters to us" card with handwritten "Keep Going" badge
 * - Production-ready backend data flow integrated with Supabase RPCs and tickets system
 */
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Linking,
  Alert,
  Modal,
  StatusBar as RNStatusBar,
  ActivityIndicator,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, {
  Path,
  Circle,
  Defs,
  LinearGradient as SvgLinearGradient,
  Stop,
  G,
  Rect,
} from 'react-native-svg';
import {
  ArrowLeft,
  Search,
  ChevronRight,
  BookOpen,
  User,
  CreditCard,
  Settings,
  Mail,
  MessageSquare,
  MapPin,
  HelpCircle,
  Zap,
  Shield,
  Users,
  X,
  Heart,
  FileText,
} from 'lucide-react-native';
import { useMyTickets, useCreateTicket } from '../hooks/useSupport';
import { useAuthStore } from '@/store/auth.store';
import { useTranslation } from 'react-i18next';
import { fontFamily, useAppTheme } from '@/theme';

// ── Help Articles & FAQ Data ──────────────────────────────────────────────────
interface HelpArticle {
  id: string;
  category: 'getting_started' | 'account' | 'payments' | 'features';
  categoryLabel: string;
  title: string;
  content: string;
}

const HELP_ARTICLES: HelpArticle[] = [
  {
    id: 'gs-1',
    category: 'getting_started',
    categoryLabel: 'Getting Started',
    title: 'How to start your Leveler journey',
    content:
      'Complete your first daily workout to awaken your leveler abilities. As you log workouts and quests, you will earn XP to level up your leveler rank from E-Rank to National Rank.',
  },
  {
    id: 'gs-2',
    category: 'getting_started',
    categoryLabel: 'Getting Started',
    title: 'Daily Quests and Streaks',
    content:
      'Daily quests reset every night at midnight local time. Completing all assigned quests maintains your daily streak and awards bonus Coins and Gems.',
  },
  {
    id: 'acc-1',
    category: 'account',
    categoryLabel: 'Account & Login',
    title: 'Updating your profile & avatar',
    content:
      'Go to the Profile tab and tap the pencil or settings icon on the Hero Card to change your Leveler username, bio, and avatar archetype (Male or Female evolution stages).',
  },
  {
    id: 'acc-2',
    category: 'account',
    categoryLabel: 'Account & Login',
    title: 'Password reset & Account security',
    content:
      'If you forget your password, use the "Forgot Password" link on the login screen. A secure recovery link will be sent to your registered email address.',
  },
  {
    id: 'pay-1',
    category: 'payments',
    categoryLabel: 'Payments & Subscriptions',
    title: 'Coins and Gems explained',
    content:
      'Coins are earned through quest completion and workouts. Gems are premium currency used for exclusive cosmetic titles, frames, and shop items.',
  },
  {
    id: 'pay-2',
    category: 'payments',
    categoryLabel: 'Payments & Subscriptions',
    title: 'Managing your subscription & restores',
    content:
      'You can manage or cancel your subscription at any time via your Google Play or Apple App Store account settings. Tap "Restore Purchases" in the Shop if needed.',
  },
  {
    id: 'feat-1',
    category: 'features',
    categoryLabel: 'Features & Usage',
    title: 'Boss Battles & World Raids',
    content:
      'Boss Raids allow levelers to team up and deal damage by completing high-intensity missions. Defeating a boss awards rare titles, bonus XP, and equipment.',
  },
  {
    id: 'feat-2',
    category: 'features',
    categoryLabel: 'Features & Usage',
    title: 'Global Ranks & Percentiles',
    content:
      'Your global rank is calculated dynamically across all active levelers worldwide based on total lifetime XP. Climb the tiers from Bronze to Silver, Gold, Platinum, and Sovereign.',
  },
];

const FAQS = [
  {
    id: 'faq-1',
    question: 'How do I level up my leveler character?',
    answer:
      'You earn XP by completing daily fitness missions, logging workouts, maintaining streaks, and participating in Boss Battles. As your XP increases, your Leveler Level and visual evolution avatar advance automatically.',
  },
  {
    id: 'faq-2',
    question: 'Are workouts verified?',
    answer:
      'Yes, missions validate repetition counts, distance tracking, and completion timestamps securely through our backend progression engine to ensure fair leaderboards.',
  },
  {
    id: 'faq-3',
    question: 'How do I contact the support team?',
    answer:
      'You can tap "Live Chat" directly below to start an in-app support conversation, or email us at reallevling@gmail.com. We respond to all inquiries within 24 hours.',
  },
  {
    id: 'faq-4',
    question: 'Can I change my avatar archetype between Male and Female?',
    answer:
      'Yes! Open the Profile tab, tap "Edit Profile", and switch between Male and Female archetypes at any time. Your evolution stage will automatically match your current level.',
  },
  {
    id: 'faq-5',
    question: 'Is my personal workout data private?',
    answer:
      'Yes. Your account information is protected by industry-standard encryption and Row-Level Security. We do not sell your personal data. Read our Privacy Policy for full details.',
  },
];

export function HelpSupportScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const user = useAuthStore((s) => s.user);
  const { colors: themeColors, isLight } = useAppTheme();
  const { t } = useTranslation();

  const { data: tickets } = useMyTickets();
  const { mutateAsync: createTicket, isPending: isCreatingChat } = useCreateTicket();

  // Modals state
  const [searchModalVisible, setSearchModalVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryModalVisible, setCategoryModalVisible] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [faqModalVisible, setFaqModalVisible] = useState(false);
  const [expandedFaqId, setExpandedFaqId] = useState<string | null>(null);

  useEffect(() => {
    RNStatusBar.setHidden(true, 'fade');
    return () => {
      RNStatusBar.setHidden(false, 'fade');
    };
  }, []);

  // ── Actions ─────────────────────────────────────────────────────────────────
  const handleOpenEmail = async (email: string) => {
    const url = `mailto:${email}`;
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        Alert.alert('Email Support', `Please email us directly at:\n${email}`);
      }
    } catch {
      Alert.alert('Email Support', `Please email us directly at:\n${email}`);
    }
  };

  const handleOpenLocation = () => {
    const mapUrl =
      'https://www.google.com/maps/search/?api=1&query=CBD+Belapur,+Maharashtra,+India';
    Linking.openURL(mapUrl).catch(() => {
      Alert.alert('Registered Office', 'CBD Belapur, Maharashtra, India');
    });
  };

  const handleLiveChat = async () => {
    if (!user) {
      Alert.alert('Login Required', 'Please log in to start a live support conversation.');
      return;
    }

    try {
      // 1. Check if user already has an active open/pending ticket
      const activeTicket = tickets?.find((t: any) => t.status === 'open' || t.status === 'pending');

      if (activeTicket) {
        router.push(`/(app)/profile/support/tickets/${activeTicket.id}`);
        return;
      }

      // 2. If no active ticket, auto-create a Live Support conversation
      const newTicket = await createTicket({
        category: 'General Inquiry',
        subject: 'Live Support Chat',
        description: 'User initiated Live Support Chat session.',
      });

      if (newTicket?.id) {
        router.push(`/(app)/profile/support/tickets/${newTicket.id}`);
      } else {
        router.push('/(app)/profile/support/tickets');
      }
    } catch {
      // Fallback to tickets list if creation rate-limited or error
      router.push('/(app)/profile/support/tickets');
    }
  };

  const handleOpenCategory = (catKey: string) => {
    setSelectedCategory(catKey);
    setCategoryModalVisible(true);
  };

  // Filtered search results
  const searchResults = HELP_ARTICLES.filter((item) => {
    if (!searchQuery.trim()) return false;
    const q = searchQuery.toLowerCase();
    return (
      item.title.toLowerCase().includes(q) ||
      item.content.toLowerCase().includes(q) ||
      item.categoryLabel.toLowerCase().includes(q)
    );
  });

  const categoryArticles = HELP_ARTICLES.filter((item) => item.category === selectedCategory);

  return (
    <View
      style={[
        styles.container,
        { paddingTop: 16, backgroundColor: isLight ? themeColors.bg.void : '#03030A' },
      ]}
    >
      <StatusBar hidden={true} />

      {/* ── Header ── */}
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
          {t('helpSupport.title', 'Help and Support')}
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
        {/* ── Hero / We're Here To Help Card ── */}
        <LinearGradient
          colors={
            isLight
              ? (['#F3E8FF', '#FAF5FF', '#FFFFFF'] as const)
              : (['#181032', '#0F0B22', '#090716'] as const)
          }
          end={{ x: 1, y: 1 }}
          start={{ x: 0, y: 0 }}
          style={[
            styles.heroCard,
            { borderColor: isLight ? 'rgba(168, 85, 247, 0.25)' : 'rgba(147, 95, 248, 0.35)' },
          ]}
        >
          <View style={styles.heroTopRow}>
            {/* Left Content */}
            <View style={styles.heroTextContainer}>
              <Text style={styles.brandTag}>REAL LEVELING</Text>
              <Text
                style={[
                  styles.heroTitle,
                  { color: isLight ? themeColors.text.primary : '#FFFFFF' },
                ]}
              >
                We’re Here{'\n'}To Help
              </Text>
              <Text
                style={[
                  styles.heroDescription,
                  { color: isLight ? themeColors.text.secondary : '#9E9EB2' },
                ]}
              >
                Have a question, issue, or feedback?{'\n'}Our team is always ready to support you.
              </Text>
              <View style={styles.heroUnderline} />
            </View>

            {/* Right Headset & Chat Illustration */}
            <View style={styles.heroIllustrationWrapper}>
              <View style={styles.heroGlowOrb} />
              <View style={styles.heroGlowSecondary} />

              {/* Floating Badge: Question Mark */}
              <View style={styles.floatingQuestionBadge}>
                <HelpCircle color="#D8B4FE" size={14} />
              </View>

              {/* Floating Badge: Chat bubble */}
              <View style={styles.floatingChatBadge}>
                <MessageSquare color="#D8B4FE" size={12} />
              </View>

              {/* Floating Script: Learn Grow Together */}
              <View style={styles.floatingScriptContainer}>
                <Text style={styles.scriptTextLine}>Learn</Text>
                <Text style={styles.scriptTextLineAccent}>Grow</Text>
                <Text style={styles.scriptTextLine}>Together</Text>
              </View>

              {/* Central 3D Headset SVG */}
              <Svg height={105} viewBox="0 0 105 105" width={105}>
                <Defs>
                  <SvgLinearGradient id="headbandGrad" x1="0%" x2="100%" y1="0%" y2="100%">
                    <Stop offset="0%" stopColor="#C084FC" />
                    <Stop offset="50%" stopColor="#8B5CF6" />
                    <Stop offset="100%" stopColor="#6D28D9" />
                  </SvgLinearGradient>
                  <SvgLinearGradient id="earcupGrad" x1="0%" x2="100%" y1="0%" y2="100%">
                    <Stop offset="0%" stopColor="#DDD6FE" />
                    <Stop offset="50%" stopColor="#A78BFA" />
                    <Stop offset="100%" stopColor="#7C3AED" />
                  </SvgLinearGradient>
                  <SvgLinearGradient id="bubbleGrad" x1="0%" x2="100%" y1="0%" y2="100%">
                    <Stop offset="0%" stopColor="#FFFFFF" />
                    <Stop offset="100%" stopColor="#EDE9FE" />
                  </SvgLinearGradient>
                </Defs>

                {/* Headset Arc Band */}
                <Path
                  d="M26 62 C22 28 82 28 78 62"
                  fill="none"
                  stroke="url(#headbandGrad)"
                  strokeLinecap="round"
                  strokeWidth="8"
                />

                {/* Center Chat Bubble */}
                <G>
                  <Path
                    d="M36 46 Q36 34 52 34 Q68 34 68 46 Q68 58 56 58 L46 64 L48 58 Q36 58 36 46 Z"
                    fill="url(#bubbleGrad)"
                    stroke="rgba(167, 139, 250, 0.5)"
                    strokeWidth="1"
                  />
                  {/* Speech dots */}
                  <Circle cx="46" cy="46" fill="#7C3AED" r="2.2" />
                  <Circle cx="52" cy="46" fill="#7C3AED" r="2.2" />
                  <Circle cx="58" cy="46" fill="#7C3AED" r="2.2" />
                </G>

                {/* Left Earcup */}
                <Rect
                  fill="url(#earcupGrad)"
                  height="26"
                  rx="7"
                  stroke="#E9D5FF"
                  strokeWidth="0.8"
                  width="14"
                  x="18"
                  y="52"
                />

                {/* Right Earcup */}
                <Rect
                  fill="url(#earcupGrad)"
                  height="26"
                  rx="7"
                  stroke="#E9D5FF"
                  strokeWidth="0.8"
                  width="14"
                  x="72"
                  y="52"
                />

                {/* Microphone boom */}
                <Path
                  d="M78 72 Q74 88 56 88"
                  fill="none"
                  stroke="#8B5CF6"
                  strokeLinecap="round"
                  strokeWidth="3.5"
                />
                <Circle cx="56" cy="88" fill="#4C1D95" r="4" stroke="#C084FC" strokeWidth="1" />
              </Svg>
            </View>
          </View>

          {/* Benefit Indicators Row */}
          <View
            style={[
              styles.benefitsRow,
              {
                borderTopColor: isLight ? 'rgba(139, 60, 247, 0.15)' : 'rgba(255, 255, 255, 0.08)',
              },
            ]}
          >
            {/* 1. Quick Assistance */}
            <View style={styles.benefitItem}>
              <View
                style={[
                  styles.benefitIconBox,
                  {
                    backgroundColor: isLight
                      ? 'rgba(139, 60, 247, 0.12)'
                      : 'rgba(139, 60, 247, 0.22)',
                  },
                ]}
              >
                <Zap color="#C084FC" size={13.5} />
              </View>
              <Text
                numberOfLines={2}
                style={[
                  styles.benefitText,
                  { color: isLight ? themeColors.text.primary : '#FFFFFF' },
                ]}
              >
                Quick{'\n'}Assistance
              </Text>
            </View>

            <View
              style={[
                styles.benefitDivider,
                {
                  backgroundColor: isLight
                    ? 'rgba(139, 60, 247, 0.15)'
                    : 'rgba(255, 255, 255, 0.08)',
                },
              ]}
            />

            {/* 2. Safe & Secure */}
            <View style={[styles.benefitItem, styles.benefitItemCenter]}>
              <View
                style={[
                  styles.benefitIconBox,
                  {
                    backgroundColor: isLight
                      ? 'rgba(139, 60, 247, 0.12)'
                      : 'rgba(139, 60, 247, 0.22)',
                  },
                ]}
              >
                <Shield color="#C084FC" size={13.5} />
              </View>
              <Text
                numberOfLines={2}
                style={[
                  styles.benefitText,
                  { color: isLight ? themeColors.text.primary : '#FFFFFF' },
                ]}
              >
                Safe & Secure{'\n'}Support
              </Text>
            </View>

            <View
              style={[
                styles.benefitDivider,
                {
                  backgroundColor: isLight
                    ? 'rgba(139, 60, 247, 0.15)'
                    : 'rgba(255, 255, 255, 0.08)',
                },
              ]}
            />

            {/* 3. Real People */}
            <View style={[styles.benefitItem, styles.benefitItemEnd]}>
              <View
                style={[
                  styles.benefitIconBox,
                  {
                    backgroundColor: isLight
                      ? 'rgba(139, 60, 247, 0.12)'
                      : 'rgba(139, 60, 247, 0.22)',
                  },
                ]}
              >
                <Users color="#C084FC" size={13.5} />
              </View>
              <Text
                numberOfLines={2}
                style={[
                  styles.benefitText,
                  { color: isLight ? themeColors.text.primary : '#FFFFFF' },
                ]}
              >
                Real People{'\n'}Real Solutions
              </Text>
            </View>
          </View>
        </LinearGradient>

        {/* ── Search for help Card ── */}
        <TouchableOpacity
          activeOpacity={0.85}
          style={[
            styles.searchCard,
            {
              backgroundColor: isLight ? themeColors.bg.surface : '#0C0A16',
              borderColor: isLight ? themeColors.border.subtle : 'rgba(139, 60, 247, 0.22)',
            },
          ]}
          onPress={() => setSearchModalVisible(true)}
        >
          <View
            style={[
              styles.searchIconBox,
              { backgroundColor: isLight ? 'rgba(139, 60, 247, 0.1)' : 'rgba(139, 60, 247, 0.16)' },
            ]}
          >
            <Search color="#C084FC" size={20} />
          </View>
          <View style={styles.searchTextBox}>
            <Text
              style={[
                styles.searchTitle,
                { color: isLight ? themeColors.text.primary : '#FFFFFF' },
              ]}
            >
              Search for help...
            </Text>
            <Text
              style={[
                styles.searchSubtitle,
                { color: isLight ? themeColors.text.secondary : '#7E7E94' },
              ]}
            >
              Find answers to common questions
            </Text>
          </View>
          <ChevronRight color={isLight ? themeColors.text.muted : '#4A4A60'} size={20} />
        </TouchableOpacity>

        {/* ── Quick Help Section ── */}
        <View style={styles.sectionHeaderRow}>
          <View style={styles.sectionAccentBar} />
          <Text
            style={[styles.sectionTitle, { color: isLight ? themeColors.text.primary : '#FFFFFF' }]}
          >
            Quick Help
          </Text>
        </View>
        <Text
          style={[
            styles.sectionSubtitle,
            { color: isLight ? themeColors.text.secondary : '#7E7E94' },
          ]}
        >
          Browse common topics to find answers quickly.
        </Text>

        {/* 2x2 Quick Help Grid */}
        <View style={styles.gridContainer}>
          {/* Row 1 */}
          <View style={styles.gridRow}>
            {/* Getting Started */}
            <TouchableOpacity
              activeOpacity={0.8}
              style={[
                styles.gridCard,
                {
                  backgroundColor: isLight ? themeColors.bg.surface : '#0C0A16',
                  borderColor: isLight ? themeColors.border.subtle : 'rgba(255, 255, 255, 0.06)',
                },
              ]}
              onPress={() => handleOpenCategory('getting_started')}
            >
              <View style={styles.gridCardTop}>
                <View
                  style={[
                    styles.gridIconBox,
                    {
                      backgroundColor: isLight
                        ? 'rgba(139, 60, 247, 0.1)'
                        : 'rgba(139, 60, 247, 0.16)',
                    },
                  ]}
                >
                  <BookOpen color="#C084FC" size={20} />
                </View>
                <ChevronRight color={isLight ? themeColors.text.muted : '#4A4A60'} size={18} />
              </View>
              <Text
                style={[
                  styles.gridCardTitle,
                  { color: isLight ? themeColors.text.primary : '#FFFFFF' },
                ]}
              >
                Getting Started
              </Text>
              <Text
                style={[
                  styles.gridCardDesc,
                  { color: isLight ? themeColors.text.secondary : '#7E7E94' },
                ]}
              >
                Learn how to use the app
              </Text>
            </TouchableOpacity>

            {/* Account & Login */}
            <TouchableOpacity
              activeOpacity={0.8}
              style={[
                styles.gridCard,
                {
                  backgroundColor: isLight ? themeColors.bg.surface : '#0C0A16',
                  borderColor: isLight ? themeColors.border.subtle : 'rgba(255, 255, 255, 0.06)',
                },
              ]}
              onPress={() => handleOpenCategory('account')}
            >
              <View style={styles.gridCardTop}>
                <View
                  style={[
                    styles.gridIconBox,
                    {
                      backgroundColor: isLight
                        ? 'rgba(139, 60, 247, 0.1)'
                        : 'rgba(139, 60, 247, 0.16)',
                    },
                  ]}
                >
                  <User color="#C084FC" size={20} />
                </View>
                <ChevronRight color={isLight ? themeColors.text.muted : '#4A4A60'} size={18} />
              </View>
              <Text
                style={[
                  styles.gridCardTitle,
                  { color: isLight ? themeColors.text.primary : '#FFFFFF' },
                ]}
              >
                Account & Login
              </Text>
              <Text
                style={[
                  styles.gridCardDesc,
                  { color: isLight ? themeColors.text.secondary : '#7E7E94' },
                ]}
              >
                Manage your account
              </Text>
            </TouchableOpacity>
          </View>

          {/* Row 2 */}
          <View style={styles.gridRow}>
            {/* Payments & Subscriptions */}
            <TouchableOpacity
              activeOpacity={0.8}
              style={[
                styles.gridCard,
                {
                  backgroundColor: isLight ? themeColors.bg.surface : '#0C0A16',
                  borderColor: isLight ? themeColors.border.subtle : 'rgba(255, 255, 255, 0.06)',
                },
              ]}
              onPress={() => handleOpenCategory('payments')}
            >
              <View style={styles.gridCardTop}>
                <View
                  style={[
                    styles.gridIconBox,
                    {
                      backgroundColor: isLight
                        ? 'rgba(139, 60, 247, 0.1)'
                        : 'rgba(139, 60, 247, 0.16)',
                    },
                  ]}
                >
                  <CreditCard color="#C084FC" size={20} />
                </View>
                <ChevronRight color={isLight ? themeColors.text.muted : '#4A4A60'} size={18} />
              </View>
              <Text
                style={[
                  styles.gridCardTitle,
                  { color: isLight ? themeColors.text.primary : '#FFFFFF' },
                ]}
              >
                Payments & Subscriptions
              </Text>
              <Text
                style={[
                  styles.gridCardDesc,
                  { color: isLight ? themeColors.text.secondary : '#7E7E94' },
                ]}
              >
                Billing and subscription help
              </Text>
            </TouchableOpacity>

            {/* Features & Usage */}
            <TouchableOpacity
              activeOpacity={0.8}
              style={[
                styles.gridCard,
                {
                  backgroundColor: isLight ? themeColors.bg.surface : '#0C0A16',
                  borderColor: isLight ? themeColors.border.subtle : 'rgba(255, 255, 255, 0.06)',
                },
              ]}
              onPress={() => handleOpenCategory('features')}
            >
              <View style={styles.gridCardTop}>
                <View
                  style={[
                    styles.gridIconBox,
                    {
                      backgroundColor: isLight
                        ? 'rgba(139, 60, 247, 0.1)'
                        : 'rgba(139, 60, 247, 0.16)',
                    },
                  ]}
                >
                  <Settings color="#C084FC" size={20} />
                </View>
                <ChevronRight color={isLight ? themeColors.text.muted : '#4A4A60'} size={18} />
              </View>
              <Text
                style={[
                  styles.gridCardTitle,
                  { color: isLight ? themeColors.text.primary : '#FFFFFF' },
                ]}
              >
                Features & Usage
              </Text>
              <Text
                style={[
                  styles.gridCardDesc,
                  { color: isLight ? themeColors.text.secondary : '#7E7E94' },
                ]}
              >
                Learn about app features
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* ── Contact Us Section ── */}
        <View style={styles.sectionHeaderRow}>
          <View style={styles.sectionAccentBar} />
          <Text
            style={[styles.sectionTitle, { color: isLight ? themeColors.text.primary : '#FFFFFF' }]}
          >
            Contact Us
          </Text>
        </View>
        <Text
          style={[
            styles.sectionSubtitle,
            { color: isLight ? themeColors.text.secondary : '#7E7E94' },
          ]}
        >
          Still need help? Reach out to our team directly.
        </Text>

        <View
          style={[
            styles.contactCard,
            {
              backgroundColor: isLight ? themeColors.bg.surface : '#0C0A16',
              borderColor: isLight ? themeColors.border.subtle : 'rgba(255, 255, 255, 0.06)',
            },
          ]}
        >
          {/* Row 1: Support Email */}
          <TouchableOpacity
            activeOpacity={0.7}
            style={styles.contactRow}
            onPress={() => handleOpenEmail('reallevling@gmail.com')}
          >
            <View
              style={[
                styles.contactIconBox,
                {
                  backgroundColor: isLight ? 'rgba(139, 60, 247, 0.1)' : 'rgba(139, 60, 247, 0.15)',
                },
              ]}
            >
              <Mail color="#A855F7" size={18} />
            </View>
            <View style={styles.contactTextBox}>
              <Text
                style={[
                  styles.contactLabel,
                  { color: isLight ? themeColors.text.secondary : '#7E7E94' },
                ]}
              >
                Support Email
              </Text>
              <Text style={styles.contactValuePurple}>reallevling@gmail.com</Text>
              <Text
                style={[
                  styles.contactSubInfo,
                  { color: isLight ? themeColors.text.muted : '#606078' },
                ]}
              >
                We usually respond within 24 hours
              </Text>
            </View>
            <ChevronRight color={isLight ? themeColors.text.muted : '#4A4A60'} size={18} />
          </TouchableOpacity>

          <View
            style={[
              styles.contactRowDivider,
              {
                backgroundColor: isLight ? themeColors.border.subtle : 'rgba(255, 255, 255, 0.04)',
              },
            ]}
          />

          {/* Row 2: Live Chat */}
          <TouchableOpacity
            activeOpacity={0.7}
            disabled={isCreatingChat}
            style={styles.contactRow}
            onPress={handleLiveChat}
          >
            <View
              style={[
                styles.contactIconBox,
                {
                  backgroundColor: isLight ? 'rgba(139, 60, 247, 0.1)' : 'rgba(139, 60, 247, 0.15)',
                },
              ]}
            >
              {isCreatingChat ? (
                <ActivityIndicator color="#A855F7" size="small" />
              ) : (
                <MessageSquare color="#A855F7" size={18} />
              )}
            </View>
            <View style={styles.contactTextBox}>
              <Text
                style={[
                  styles.contactLabel,
                  { color: isLight ? themeColors.text.secondary : '#7E7E94' },
                ]}
              >
                Live Chat
              </Text>
              <Text
                style={[
                  styles.contactValueWhite,
                  { color: isLight ? themeColors.text.primary : '#E2E8F0' },
                ]}
              >
                Chat with our support team
              </Text>
              <Text
                style={[
                  styles.contactSubInfo,
                  { color: isLight ? themeColors.text.muted : '#606078' },
                ]}
              >
                Available 10 AM – 8 PM (IST)
              </Text>
            </View>
            <ChevronRight color={isLight ? themeColors.text.muted : '#4A4A60'} size={18} />
          </TouchableOpacity>

          <View
            style={[
              styles.contactRowDivider,
              {
                backgroundColor: isLight ? themeColors.border.subtle : 'rgba(255, 255, 255, 0.04)',
              },
            ]}
          />

          {/* Row 3: Office Address */}
          <TouchableOpacity
            activeOpacity={0.7}
            style={styles.contactRow}
            onPress={handleOpenLocation}
          >
            <View
              style={[
                styles.contactIconBox,
                {
                  backgroundColor: isLight ? 'rgba(139, 60, 247, 0.1)' : 'rgba(139, 60, 247, 0.15)',
                },
              ]}
            >
              <MapPin color="#A855F7" size={18} />
            </View>
            <View style={styles.contactTextBox}>
              <Text
                style={[
                  styles.contactLabel,
                  { color: isLight ? themeColors.text.secondary : '#7E7E94' },
                ]}
              >
                Office Address
              </Text>
              <Text
                style={[
                  styles.contactValueWhite,
                  { color: isLight ? themeColors.text.primary : '#E2E8F0' },
                ]}
              >
                CBD Belapur, Maharashtra, India
              </Text>
              <Text
                style={[
                  styles.contactSubInfo,
                  { color: isLight ? themeColors.text.muted : '#606078' },
                ]}
              >
                Our registered office
              </Text>
            </View>
            <ChevronRight color={isLight ? themeColors.text.muted : '#4A4A60'} size={18} />
          </TouchableOpacity>
        </View>

        {/* ── Frequently Asked Questions CTA Card ── */}
        <TouchableOpacity
          activeOpacity={0.88}
          style={styles.faqCtaWrapper}
          onPress={() => setFaqModalVisible(true)}
        >
          <LinearGradient
            colors={isLight ? (['#FAF5FF', '#F3E8FF'] as const) : (['#181032', '#120D25'] as const)}
            end={{ x: 1, y: 1 }}
            start={{ x: 0, y: 0 }}
            style={[
              styles.faqCtaCard,
              { borderColor: isLight ? 'rgba(139, 60, 247, 0.2)' : 'rgba(139, 60, 247, 0.22)' },
            ]}
          >
            <View
              style={[
                styles.faqIconBox,
                {
                  backgroundColor: isLight
                    ? 'rgba(139, 60, 247, 0.12)'
                    : 'rgba(139, 60, 247, 0.18)',
                },
              ]}
            >
              <HelpCircle color="#D8B4FE" size={22} />
            </View>
            <View style={styles.faqTextBox}>
              <Text style={[styles.faqTitle, { color: isLight ? '#7C3AED' : '#FFFFFF' }]}>
                Frequently Asked Questions
              </Text>
              <Text
                style={[
                  styles.faqSubtitle,
                  { color: isLight ? themeColors.text.secondary : '#9E9EB2' },
                ]}
              >
                Find instant answers to common questions
              </Text>
            </View>
            <ChevronRight color="#A855F7" size={20} />
          </LinearGradient>
        </TouchableOpacity>

        {/* ── Motivational / Support Quote Card ── */}
        <View
          style={[
            styles.motivationalCard,
            {
              backgroundColor: isLight ? themeColors.bg.surface : '#0C0A16',
              borderColor: isLight ? themeColors.border.subtle : 'rgba(139, 60, 247, 0.18)',
            },
          ]}
        >
          <View style={styles.motivationalLeft}>
            <Text style={styles.quoteSymbol}>“</Text>
            <Text
              style={[
                styles.motivationalTitle,
                { color: isLight ? themeColors.text.primary : '#FFFFFF' },
              ]}
            >
              Your progress matters to us.
            </Text>
            <Text
              style={[
                styles.motivationalDesc,
                { color: isLight ? themeColors.text.secondary : '#9E9EB2' },
              ]}
            >
              We’re always here to support your learning journey.
            </Text>
          </View>
          <View style={styles.motivationalRight}>
            <Heart color="#C084FC" fill="#C084FC" size={20} style={{ marginBottom: 4 }} />
            <Text style={styles.keepGoingScript}>Keep{'\n'}Going</Text>
          </View>
        </View>

        {/* ── Footer ── */}
        <View style={styles.footerContainer}>
          <Text
            style={[styles.footerText, { color: isLight ? themeColors.text.muted : '#4A4A60' }]}
          >
            © 2026 REAL LEVELING. All rights reserved.
          </Text>
        </View>
      </ScrollView>

      {/* ═══════════════════════════════════════════════════════════════════════ */}
      {/* ── SEARCH MODAL ── */}
      {/* ═══════════════════════════════════════════════════════════════════════ */}
      <Modal
        animationType="slide"
        transparent={false}
        visible={searchModalVisible}
        onRequestClose={() => setSearchModalVisible(false)}
      >
        <View
          style={[
            styles.modalScreen,
            {
              paddingTop: insets.top || 16,
              backgroundColor: isLight ? themeColors.bg.void : '#03030A',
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
            <TouchableOpacity style={styles.backBtn} onPress={() => setSearchModalVisible(false)}>
              <ArrowLeft color={isLight ? themeColors.text.primary : '#FFFFFF'} size={24} />
            </TouchableOpacity>
            <Text
              style={[
                styles.headerTitle,
                { color: isLight ? themeColors.text.primary : '#FFFFFF' },
              ]}
            >
              Search Help Center
            </Text>
            <View style={styles.headerSpacer} />
          </View>

          <View
            style={[
              styles.modalSearchInputWrapper,
              {
                backgroundColor: isLight ? themeColors.bg.surface : '#0C0A16',
                borderColor: isLight ? 'rgba(139, 60, 247, 0.25)' : 'rgba(139, 60, 247, 0.3)',
              },
            ]}
          >
            <Search color="#A855F7" size={18} />
            <TextInput
              autoFocus
              placeholder="Search topics, questions, features..."
              placeholderTextColor={isLight ? '#94A3B8' : '#7E7E94'}
              style={[
                styles.modalSearchInput,
                { color: isLight ? themeColors.text.primary : '#FFFFFF' },
              ]}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <X color={isLight ? themeColors.text.muted : '#7E7E94'} size={18} />
              </TouchableOpacity>
            )}
          </View>

          <ScrollView contentContainerStyle={styles.modalResultsScroll}>
            {searchQuery.trim().length === 0 ? (
              <View style={styles.modalEmptyState}>
                <HelpCircle
                  color={isLight ? themeColors.text.muted : '#4A4A60'}
                  size={48}
                  style={{ marginBottom: 12 }}
                />
                <Text
                  style={[
                    styles.modalEmptyTitle,
                    { color: isLight ? themeColors.text.primary : '#FFFFFF' },
                  ]}
                >
                  Type to Search Help Topics
                </Text>
                <Text
                  style={[
                    styles.modalEmptySubtitle,
                    { color: isLight ? themeColors.text.secondary : '#7E7E94' },
                  ]}
                >
                  Search for quests, workouts, account settings, subscriptions, or ranks.
                </Text>
              </View>
            ) : searchResults.length === 0 ? (
              <View style={styles.modalEmptyState}>
                <FileText
                  color={isLight ? themeColors.text.muted : '#4A4A60'}
                  size={48}
                  style={{ marginBottom: 12 }}
                />
                <Text
                  style={[
                    styles.modalEmptyTitle,
                    { color: isLight ? themeColors.text.primary : '#FFFFFF' },
                  ]}
                >
                  No Results Found
                </Text>
                <Text
                  style={[
                    styles.modalEmptySubtitle,
                    { color: isLight ? themeColors.text.secondary : '#7E7E94' },
                  ]}
                >
                  We couldn't find anything matching "{searchQuery}". Try a different term or start
                  a live chat.
                </Text>
              </View>
            ) : (
              searchResults.map((item) => (
                <View
                  key={item.id}
                  style={[
                    styles.articleCard,
                    {
                      backgroundColor: isLight ? themeColors.bg.surface : '#0C0A16',
                      borderColor: isLight
                        ? themeColors.border.subtle
                        : 'rgba(255, 255, 255, 0.06)',
                    },
                  ]}
                >
                  <View style={styles.articleCategoryBadge}>
                    <Text style={styles.articleCategoryText}>{item.categoryLabel}</Text>
                  </View>
                  <Text
                    style={[
                      styles.articleTitle,
                      { color: isLight ? themeColors.text.primary : '#FFFFFF' },
                    ]}
                  >
                    {item.title}
                  </Text>
                  <Text
                    style={[
                      styles.articleContent,
                      { color: isLight ? themeColors.text.secondary : '#9E9EB2' },
                    ]}
                  >
                    {item.content}
                  </Text>
                </View>
              ))
            )}
          </ScrollView>
        </View>
      </Modal>

      {/* ═══════════════════════════════════════════════════════════════════════ */}
      {/* ── CATEGORY ARTICLES MODAL ── */}
      {/* ═══════════════════════════════════════════════════════════════════════ */}
      <Modal
        animationType="slide"
        transparent={false}
        visible={categoryModalVisible}
        onRequestClose={() => setCategoryModalVisible(false)}
      >
        <View
          style={[
            styles.modalScreen,
            {
              paddingTop: insets.top || 16,
              backgroundColor: isLight ? themeColors.bg.void : '#03030A',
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
            <TouchableOpacity style={styles.backBtn} onPress={() => setCategoryModalVisible(false)}>
              <ArrowLeft color={isLight ? themeColors.text.primary : '#FFFFFF'} size={24} />
            </TouchableOpacity>
            <Text
              style={[
                styles.headerTitle,
                { color: isLight ? themeColors.text.primary : '#FFFFFF' },
              ]}
            >
              {categoryArticles[0]?.categoryLabel || 'Help Topics'}
            </Text>
            <View style={styles.headerSpacer} />
          </View>

          <ScrollView contentContainerStyle={styles.modalResultsScroll}>
            {categoryArticles.map((item) => (
              <View
                key={item.id}
                style={[
                  styles.articleCard,
                  {
                    backgroundColor: isLight ? themeColors.bg.surface : '#0C0A16',
                    borderColor: isLight ? themeColors.border.subtle : 'rgba(255, 255, 255, 0.06)',
                  },
                ]}
              >
                <Text
                  style={[
                    styles.articleTitle,
                    { color: isLight ? themeColors.text.primary : '#FFFFFF' },
                  ]}
                >
                  {item.title}
                </Text>
                <Text
                  style={[
                    styles.articleContent,
                    { color: isLight ? themeColors.text.secondary : '#9E9EB2' },
                  ]}
                >
                  {item.content}
                </Text>
              </View>
            ))}
          </ScrollView>
        </View>
      </Modal>

      {/* ═══════════════════════════════════════════════════════════════════════ */}
      {/* ── FAQ MODAL ── */}
      {/* ═══════════════════════════════════════════════════════════════════════ */}
      <Modal
        animationType="slide"
        transparent={false}
        visible={faqModalVisible}
        onRequestClose={() => setFaqModalVisible(false)}
      >
        <View
          style={[
            styles.modalScreen,
            {
              paddingTop: insets.top || 16,
              backgroundColor: isLight ? themeColors.bg.void : '#03030A',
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
            <TouchableOpacity style={styles.backBtn} onPress={() => setFaqModalVisible(false)}>
              <ArrowLeft color={isLight ? themeColors.text.primary : '#FFFFFF'} size={24} />
            </TouchableOpacity>
            <Text
              style={[
                styles.headerTitle,
                { color: isLight ? themeColors.text.primary : '#FFFFFF' },
              ]}
            >
              Frequently Asked Questions
            </Text>
            <View style={styles.headerSpacer} />
          </View>

          <ScrollView contentContainerStyle={styles.modalResultsScroll}>
            {FAQS.map((faq) => {
              const isExpanded = expandedFaqId === faq.id;
              return (
                <TouchableOpacity
                  key={faq.id}
                  activeOpacity={0.8}
                  style={[
                    styles.faqAccordionCard,
                    {
                      backgroundColor: isLight ? themeColors.bg.surface : '#0C0A16',
                      borderColor: isLight
                        ? themeColors.border.subtle
                        : 'rgba(255, 255, 255, 0.06)',
                    },
                  ]}
                  onPress={() => setExpandedFaqId(isExpanded ? null : faq.id)}
                >
                  <View style={styles.faqAccordionHeader}>
                    <Text
                      style={[
                        styles.faqAccordionQuestion,
                        { color: isLight ? themeColors.text.primary : '#FFFFFF' },
                      ]}
                    >
                      {faq.question}
                    </Text>
                    <ChevronRight
                      color="#A855F7"
                      size={18}
                      style={{
                        transform: [{ rotate: isExpanded ? '90deg' : '0deg' }],
                      }}
                    />
                  </View>
                  {isExpanded && (
                    <Text
                      style={[
                        styles.faqAccordionAnswer,
                        {
                          color: isLight ? themeColors.text.secondary : '#9E9EB2',
                          borderTopColor: isLight
                            ? themeColors.border.subtle
                            : 'rgba(255, 255, 255, 0.04)',
                        },
                      ]}
                    >
                      {faq.answer}
                    </Text>
                  )}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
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
    paddingTop: 8,
  },
  heroCard: {
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(147, 95, 248, 0.22)',
    paddingVertical: 16,
    paddingHorizontal: 14,
    marginBottom: 14,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroTextContainer: {
    flex: 1,
    paddingRight: 4,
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
    fontSize: 25,
    color: '#FFFFFF',
    lineHeight: 31,
    marginBottom: 6,
  },
  heroDescription: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 12,
    color: '#9E9EB2',
    lineHeight: 17,
  },
  heroUnderline: {
    width: 36,
    height: 2.5,
    backgroundColor: '#8B3CF7',
    borderRadius: 2,
    marginTop: 8,
    marginBottom: 12,
  },
  heroIllustrationWrapper: {
    width: 105,
    height: 105,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  heroGlowOrb: {
    position: 'absolute',
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: 'rgba(139, 60, 247, 0.15)',
  },
  heroGlowSecondary: {
    position: 'absolute',
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: 'rgba(168, 85, 247, 0.2)',
    top: 6,
    right: 6,
  },
  floatingQuestionBadge: {
    position: 'absolute',
    top: 2,
    left: 4,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(67, 24, 116, 0.75)',
    borderWidth: 1,
    borderColor: 'rgba(192, 132, 252, 0.4)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  floatingChatBadge: {
    position: 'absolute',
    top: 22,
    right: -4,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(67, 24, 116, 0.75)',
    borderWidth: 1,
    borderColor: 'rgba(192, 132, 252, 0.4)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  floatingScriptContainer: {
    position: 'absolute',
    top: -12,
    right: 2,
    alignItems: 'center',
    transform: [{ rotate: '12deg' }],
  },
  scriptTextLine: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 10.5,
    color: '#D8B4FE',
    lineHeight: 11,
    fontStyle: 'italic',
  },
  scriptTextLineAccent: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 12.5,
    color: '#E879F9',
    lineHeight: 12,
    fontStyle: 'italic',
  },
  benefitsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 13,
    marginTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
  },
  benefitItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    flex: 0.95,
  },
  benefitItemCenter: {
    flex: 1.12,
  },
  benefitItemEnd: {
    flex: 1.18,
  },
  benefitDivider: {
    width: 1,
    height: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    marginHorizontal: 1,
  },
  benefitIconBox: {
    width: 25,
    height: 25,
    borderRadius: 7,
    backgroundColor: 'rgba(139, 60, 247, 0.22)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  benefitText: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 9.5,
    color: '#FFFFFF',
    lineHeight: 12.5,
    flexShrink: 1,
  },
  searchCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0C0A16',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(139, 60, 247, 0.22)',
    padding: 14,
    marginBottom: 20,
  },
  searchIconBox: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: 'rgba(139, 60, 247, 0.16)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  searchTextBox: {
    flex: 1,
  },
  searchTitle: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 14.5,
    color: '#FFFFFF',
    marginBottom: 2,
  },
  searchSubtitle: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 12,
    color: '#7E7E94',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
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
    fontSize: 17,
    color: '#FFFFFF',
    letterSpacing: 0.2,
  },
  sectionSubtitle: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 12.5,
    color: '#7E7E94',
    marginBottom: 12,
  },
  gridContainer: {
    gap: 10,
    marginBottom: 22,
  },
  gridRow: {
    flexDirection: 'row',
    gap: 10,
  },
  gridCard: {
    flex: 1,
    backgroundColor: '#0C0A16',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    padding: 12,
  },
  gridCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  gridIconBox: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: 'rgba(139, 60, 247, 0.16)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  gridCardTitle: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 12.5,
    color: '#FFFFFF',
    marginBottom: 3,
  },
  gridCardDesc: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 11,
    color: '#7E7E94',
    lineHeight: 15,
  },
  contactCard: {
    backgroundColor: '#0C0A16',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    padding: 6,
    marginBottom: 16,
  },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 8,
  },
  contactIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: 'rgba(139, 60, 247, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  contactTextBox: {
    flex: 1,
  },
  contactLabel: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 11,
    color: '#7E7E94',
    marginBottom: 2,
  },
  contactValuePurple: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 13.5,
    color: '#A855F7',
  },
  contactValueWhite: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 13.5,
    color: '#E2E8F0',
  },
  contactSubInfo: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 10.5,
    color: '#606078',
    marginTop: 1,
  },
  contactRowDivider: {
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    marginHorizontal: 8,
  },
  faqCtaWrapper: {
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 16,
  },
  faqCtaCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(139, 60, 247, 0.22)',
  },
  faqIconBox: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: 'rgba(139, 60, 247, 0.18)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  faqTextBox: {
    flex: 1,
  },
  faqTitle: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 14.5,
    color: '#FFFFFF',
    marginBottom: 2,
  },
  faqSubtitle: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 11.5,
    color: '#9E9EB2',
  },
  motivationalCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#0C0A16',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(139, 60, 247, 0.18)',
    padding: 16,
    marginBottom: 20,
  },
  motivationalLeft: {
    flex: 1,
    paddingRight: 12,
  },
  quoteSymbol: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 22,
    color: '#A855F7',
    lineHeight: 20,
    marginBottom: 2,
  },
  motivationalTitle: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 13.5,
    color: '#FFFFFF',
    marginBottom: 3,
  },
  motivationalDesc: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 11.5,
    color: '#9E9EB2',
    lineHeight: 16,
  },
  motivationalRight: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 8,
  },
  keepGoingScript: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 16,
    color: '#E879F9',
    lineHeight: 16,
    fontStyle: 'italic',
    textAlign: 'center',
  },
  footerContainer: {
    marginTop: 10,
    marginBottom: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerText: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 11.5,
    color: '#4A4A60',
  },

  // ── Modal Styles ────────────────────────────────────────────────────────────
  modalScreen: {
    flex: 1,
    backgroundColor: '#03030A',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.06)',
  },
  modalSearchInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0C0A16',
    borderWidth: 1,
    borderColor: 'rgba(139, 60, 247, 0.3)',
    borderRadius: 12,
    margin: 16,
    paddingHorizontal: 14,
    height: 48,
    gap: 10,
  },
  modalSearchInput: {
    flex: 1,
    fontFamily: fontFamily.inter.regular,
    fontSize: 14,
    color: '#FFFFFF',
  },
  modalResultsScroll: {
    paddingHorizontal: 16,
    paddingBottom: 40,
    gap: 12,
  },
  modalEmptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 80,
    paddingHorizontal: 32,
  },
  modalEmptyTitle: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 16,
    color: '#FFFFFF',
    marginBottom: 6,
    textAlign: 'center',
  },
  modalEmptySubtitle: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 13,
    color: '#7E7E94',
    textAlign: 'center',
    lineHeight: 19,
  },
  articleCard: {
    backgroundColor: '#0C0A16',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    padding: 16,
    gap: 6,
  },
  articleCategoryBadge: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(168, 85, 247, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginBottom: 4,
  },
  articleCategoryText: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 10.5,
    color: '#A855F7',
    textTransform: 'uppercase',
  },
  articleTitle: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 15,
    color: '#FFFFFF',
  },
  articleContent: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 13,
    color: '#9E9EB2',
    lineHeight: 20,
  },
  faqAccordionCard: {
    backgroundColor: '#0C0A16',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    padding: 16,
  },
  faqAccordionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  faqAccordionQuestion: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 14.5,
    color: '#FFFFFF',
    flex: 1,
    paddingRight: 12,
  },
  faqAccordionAnswer: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 13,
    color: '#9E9EB2',
    lineHeight: 20,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.04)',
  },
});
