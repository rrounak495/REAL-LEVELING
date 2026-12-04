/**
 * src/features/legal/screens/TermsScreen.tsx
 *
 * Redesigned Terms & Conditions Screen matching official product design.
 * Full Dynamic Theme support for Dark, Light, and System modes.
 */
import React, { useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Linking,
  StatusBar as RNStatusBar,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, {
  Path,
  Rect,
  Defs,
  LinearGradient as SvgLinearGradient,
  Stop,
  G,
  Circle,
} from 'react-native-svg';
import {
  ArrowLeft,
  FileText,
  ExternalLink,
  ChevronRight,
  ShieldCheck,
  Users,
  AlertTriangle,
  Mail,
  MapPin,
  Scale,
  Info,
  Send,
} from 'lucide-react-native';
import { useLegalDocument } from '@/features/legal/hooks/useLegal';
import { useTheme, fontFamily } from '@/theme';
import { useTranslation } from 'react-i18next';

export function TermsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, isLight } = useTheme();
  const { t } = useTranslation();

  const { data: _document } = useLegalDocument('terms_of_service');

  useEffect(() => {
    RNStatusBar.setHidden(true, 'fade');
    return () => {
      RNStatusBar.setHidden(false, 'fade');
    };
  }, []);

  const handleOpenWebsite = async () => {
    const termsUrl = 'https://realleveling.com/terms';
    try {
      await Linking.openURL(termsUrl);
    } catch (err) {
      console.warn('Failed to open Terms URL', err);
    }
  };

  const handleOpenEmail = (email: string) => {
    Linking.openURL(`mailto:${email}`).catch((err) => {
      console.warn(`Failed to open email client for ${email}`, err);
    });
  };

  const handleOpenLocation = () => {
    const mapUrl =
      'https://www.google.com/maps/search/?api=1&query=CBD+Belapur,+Maharashtra,+India';
    Linking.openURL(mapUrl).catch((err) => {
      console.warn('Failed to open maps', err);
    });
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.bg.void, paddingTop: 16 }]}>
      <StatusBar hidden={true} />

      {/* ── Header ── */}
      <View style={[styles.header, { backgroundColor: colors.bg.void }]}>
        <TouchableOpacity
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          style={styles.backBtn}
          onPress={() => router.back()}
        >
          <ArrowLeft color={colors.text.primary} size={24} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text.primary }]}>
          {t('legal.termsTitle', 'Terms and Conditions')}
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
        {/* ── Hero / Terms Card ── */}
        <LinearGradient
          colors={isLight ? ['#F3E8FF', '#FAF5FF', '#FFFFFF'] : ['#181032', '#0F0B22', '#090716']}
          end={{ x: 1, y: 1 }}
          start={{ x: 0, y: 0 }}
          style={[
            styles.heroCard,
            {
              borderColor: isLight ? 'rgba(147, 95, 248, 0.25)' : 'rgba(147, 95, 248, 0.22)',
            },
          ]}
        >
          <View style={styles.heroTopRow}>
            {/* Left Content */}
            <View style={styles.heroTextContainer}>
              <Text style={styles.brandTag}>REAL LEVELING</Text>
              <Text style={[styles.heroTitle, { color: colors.text.primary }]}>
                Terms and{'\n'}Conditions
              </Text>
              <Text style={[styles.heroDescription, { color: colors.text.secondary }]}>
                Rules, guidelines and expectations for using our app and website.
              </Text>
              <View style={styles.heroUnderline} />
              <Text style={[styles.heroTagline, { color: colors.text.muted }]}>
                A safe, fair and positive fitness community for everyone.
              </Text>
            </View>

            {/* Right Document Illustration with Floating Badges */}
            <View style={styles.docIllustrationWrapper}>
              <View
                style={[
                  styles.docGlowBackground,
                  isLight && { backgroundColor: 'rgba(139, 60, 247, 0.1)' },
                ]}
              />
              <View
                style={[
                  styles.docGlowSecondary,
                  isLight && { backgroundColor: 'rgba(168, 85, 247, 0.14)' },
                ]}
              />

              {/* Floating Badge 1: Scales of Justice */}
              <View style={styles.floatingBadgeScales}>
                <Scale color="#D8B4FE" size={13} />
              </View>

              {/* Floating Badge 2: Shield */}
              <View style={styles.floatingBadgeShield}>
                <ShieldCheck color="#D8B4FE" size={13} />
              </View>

              {/* Floating Badge 3: Community */}
              <View style={styles.floatingBadgeUsers}>
                <Users color="#D8B4FE" size={13} />
              </View>

              {/* Central 3D Parchment Scroll & Pen */}
              <Svg height={125} viewBox="0 0 110 125" width={110}>
                <Defs>
                  <SvgLinearGradient id="parchmentGrad" x1="0%" x2="100%" y1="0%" y2="100%">
                    <Stop offset="0%" stopColor="#FFFFFF" />
                    <Stop offset="30%" stopColor="#EDE9FE" />
                    <Stop offset="100%" stopColor="#DDD6FE" />
                  </SvgLinearGradient>
                  <SvgLinearGradient id="penBodyGrad" x1="0%" x2="100%" y1="0%" y2="100%">
                    <Stop offset="0%" stopColor="#C084FC" />
                    <Stop offset="50%" stopColor="#8B5CF6" />
                    <Stop offset="100%" stopColor="#6D28D9" />
                  </SvgLinearGradient>
                  <SvgLinearGradient id="curlGrad" x1="0%" x2="100%" y1="0%" y2="0%">
                    <Stop offset="0%" stopColor="#C4B5FD" />
                    <Stop offset="100%" stopColor="#A78BFA" />
                  </SvgLinearGradient>
                </Defs>

                {/* Parchment Base Body with Curved Bottom */}
                <G>
                  {/* Top rounded curl roll */}
                  <Path
                    d="M20 18 Q55 12 90 18 C92 20 92 23 90 25 Q55 20 20 25 C18 23 18 20 20 18 Z"
                    fill="url(#curlGrad)"
                  />
                  {/* Main Sheet */}
                  <Path
                    d="M20 23 Q55 18 90 23 L86 100 Q55 94 16 100 Z"
                    fill="url(#parchmentGrad)"
                    stroke="rgba(196, 181, 253, 0.6)"
                    strokeWidth="1.2"
                  />
                  {/* Bottom curled lip */}
                  <Path
                    d="M12 98 Q55 92 92 98 Q96 108 86 112 Q55 104 14 112 Q6 106 12 98 Z"
                    fill="url(#curlGrad)"
                    stroke="rgba(167, 139, 250, 0.8)"
                    strokeWidth="1"
                  />

                  {/* Horizontal Document Text Lines */}
                  <Rect
                    fill="#A78BFA"
                    height="3"
                    opacity={0.85}
                    rx="1.5"
                    width="46"
                    x="28"
                    y="32"
                  />
                  <Rect
                    fill="#A78BFA"
                    height="3"
                    opacity={0.85}
                    rx="1.5"
                    width="50"
                    x="28"
                    y="40"
                  />
                  <Rect
                    fill="#A78BFA"
                    height="3"
                    opacity={0.85}
                    rx="1.5"
                    width="42"
                    x="28"
                    y="48"
                  />
                  <Rect
                    fill="#A78BFA"
                    height="3"
                    opacity={0.85}
                    rx="1.5"
                    width="48"
                    x="28"
                    y="56"
                  />
                  <Rect
                    fill="#A78BFA"
                    height="3"
                    opacity={0.85}
                    rx="1.5"
                    width="38"
                    x="28"
                    y="64"
                  />
                  <Rect
                    fill="#A78BFA"
                    height="3"
                    opacity={0.85}
                    rx="1.5"
                    width="44"
                    x="28"
                    y="72"
                  />

                  {/* Signature swirl */}
                  <Path
                    d="M38 84 Q44 79 50 84 T62 83 Q66 85 70 82"
                    fill="none"
                    stroke="#7C3AED"
                    strokeLinecap="round"
                    strokeWidth="1.8"
                  />

                  {/* Slanted Stylus / Pen */}
                  <G transform="rotate(35 82 86)">
                    {/* Pen barrel */}
                    <Rect
                      fill="url(#penBodyGrad)"
                      height="54"
                      rx="3.2"
                      stroke="#E9D5FF"
                      strokeWidth="0.8"
                      width="6.5"
                      x="78"
                      y="40"
                    />
                    {/* Pen grip ring */}
                    <Rect fill="#E9D5FF" height="3" opacity="0.9" width="6.5" x="78" y="80" />
                    {/* Pen nib */}
                    <Path d="M78 94 L81.25 104 L84.5 94 Z" fill="#4C1D95" />
                    <Circle cx="81.25" cy="104" fill="#FFFFFF" r="1" />
                  </G>
                </G>
              </Svg>
            </View>
          </View>

          {/* Compact Feature Strip */}
          <View
            style={[
              styles.featuresRow,
              {
                borderTopColor: isLight ? 'rgba(139, 60, 247, 0.15)' : 'rgba(255, 255, 255, 0.08)',
              },
            ]}
          >
            {/* 1. Clear Guidelines */}
            <View style={styles.featureItem}>
              <View
                style={[
                  styles.featureIconBox,
                  {
                    backgroundColor: isLight
                      ? 'rgba(139, 60, 247, 0.12)'
                      : 'rgba(139, 60, 247, 0.22)',
                  },
                ]}
              >
                <Scale color="#C084FC" size={14} />
              </View>
              <Text
                numberOfLines={2}
                style={[styles.featureText, { color: isLight ? colors.text.primary : '#FFFFFF' }]}
              >
                Clear{'\n'}Guidelines
              </Text>
            </View>

            <View
              style={[
                styles.featureDivider,
                {
                  backgroundColor: isLight
                    ? 'rgba(139, 60, 247, 0.15)'
                    : 'rgba(255, 255, 255, 0.08)',
                },
              ]}
            />

            {/* 2. Fair Community */}
            <View style={[styles.featureItem, styles.featureItemCenter]}>
              <View
                style={[
                  styles.featureIconBox,
                  {
                    backgroundColor: isLight
                      ? 'rgba(139, 60, 247, 0.12)'
                      : 'rgba(139, 60, 247, 0.22)',
                  },
                ]}
              >
                <Users color="#C084FC" size={14} />
              </View>
              <Text
                numberOfLines={2}
                style={[styles.featureText, { color: isLight ? colors.text.primary : '#FFFFFF' }]}
              >
                Fair{'\n'}Community
              </Text>
            </View>

            <View
              style={[
                styles.featureDivider,
                {
                  backgroundColor: isLight
                    ? 'rgba(139, 60, 247, 0.15)'
                    : 'rgba(255, 255, 255, 0.08)',
                },
              ]}
            />

            {/* 3. Safe Environment */}
            <View style={[styles.featureItem, styles.featureItemEnd]}>
              <View
                style={[
                  styles.featureIconBox,
                  {
                    backgroundColor: isLight
                      ? 'rgba(139, 60, 247, 0.12)'
                      : 'rgba(139, 60, 247, 0.22)',
                  },
                ]}
              >
                <ShieldCheck color="#C084FC" size={14} />
              </View>
              <Text
                numberOfLines={2}
                style={[styles.featureText, { color: isLight ? colors.text.primary : '#FFFFFF' }]}
              >
                Safe{'\n'}Environment
              </Text>
            </View>
          </View>
        </LinearGradient>

        {/* ── Website CTA Button ── */}
        <TouchableOpacity
          activeOpacity={0.88}
          style={styles.websiteBtnWrapper}
          onPress={handleOpenWebsite}
        >
          <LinearGradient
            colors={['#9333EA', '#7928CA', '#6B21A8']}
            end={{ x: 1, y: 0 }}
            start={{ x: 0, y: 0 }}
            style={styles.websiteBtn}
          >
            <View style={styles.websiteBtnIconBox}>
              <ExternalLink color="#FFFFFF" size={18} />
            </View>
            <View style={styles.websiteBtnTextBox}>
              <Text numberOfLines={2} style={styles.websiteBtnTitle}>
                Read Full Terms and Conditions on Website
              </Text>
              <Text style={styles.websiteBtnSubtitle}>
                Opens our official Terms and Conditions page
              </Text>
            </View>
            <ChevronRight color="#FFFFFF" size={20} />
          </LinearGradient>
        </TouchableOpacity>

        {/* ── Mission / Community Quote Card ── */}
        <View
          style={[
            styles.quoteCard,
            {
              backgroundColor: isLight ? '#FFFFFF' : '#0C0A16',
              borderColor: isLight ? 'rgba(139, 60, 247, 0.25)' : 'rgba(139, 60, 247, 0.18)',
            },
          ]}
        >
          <View style={styles.quoteContentRow}>
            <View style={styles.quoteLeftCol}>
              <Text style={styles.quoteMark}>“</Text>
              <Text style={[styles.quoteText, { color: colors.text.secondary }]}>
                By using REAL LEVELING, you agree to these terms and help us build a{' '}
                <Text style={styles.quoteHighlight}>safe</Text>,{' '}
                <Text style={styles.quoteHighlight}>respectful</Text>, and{' '}
                <Text style={styles.quoteHighlight}>supportive fitness community</Text> for
                everyone.
              </Text>
            </View>

            <View style={styles.quoteBadgeContainer}>
              <Text style={styles.scriptTextLine1}>Train</Text>
              <Text style={styles.scriptTextLine2}>Level Up</Text>
              <Text style={styles.scriptTextLine3}>Together</Text>
              <View style={styles.scriptUnderline} />
            </View>
          </View>
        </View>

        {/* ── Key Highlights Section ── */}
        <View style={styles.highlightsHeaderRow}>
          <Text style={[styles.highlightsTitle, { color: colors.text.primary }]}>
            Key Highlights
          </Text>
          <View style={styles.notReplacementBadge}>
            <Text style={[styles.notReplacementText, { color: colors.text.muted }]}>
              Not a replacement for full terms
            </Text>
            <Info color={colors.text.muted} size={12} style={{ marginLeft: 3 }} />
          </View>
        </View>
        <Text style={[styles.highlightsSubtitle, { color: colors.text.muted }]}>
          Here are some important points from our Terms and Conditions:
        </Text>

        {/* 2x2 Grid */}
        <View style={styles.gridContainer}>
          {/* Row 1 */}
          <View style={styles.gridRow}>
            {/* Card 1: Account Usage */}
            <View
              style={[
                styles.gridCard,
                {
                  backgroundColor: isLight ? '#FFFFFF' : '#0C0A16',
                  borderColor: isLight ? 'rgba(226, 232, 240, 0.9)' : 'rgba(255, 255, 255, 0.06)',
                },
              ]}
            >
              <View
                style={[
                  styles.gridIconBox,
                  isLight && { backgroundColor: 'rgba(139, 60, 247, 0.1)' },
                ]}
              >
                <Users color="#C084FC" size={20} />
              </View>
              <Text style={[styles.gridCardTitle, { color: colors.text.primary }]}>
                Account Usage
              </Text>
              <Text style={[styles.gridCardDesc, { color: colors.text.secondary }]}>
                You are responsible for maintaining the security of your account.
              </Text>
            </View>

            {/* Card 2: Acceptable Use */}
            <View
              style={[
                styles.gridCard,
                {
                  backgroundColor: isLight ? '#FFFFFF' : '#0C0A16',
                  borderColor: isLight ? 'rgba(226, 232, 240, 0.9)' : 'rgba(255, 255, 255, 0.06)',
                },
              ]}
            >
              <View
                style={[
                  styles.gridIconBox,
                  isLight && { backgroundColor: 'rgba(139, 60, 247, 0.1)' },
                ]}
              >
                <ShieldCheck color="#C084FC" size={20} />
              </View>
              <Text style={[styles.gridCardTitle, { color: colors.text.primary }]}>
                Acceptable Use
              </Text>
              <Text style={[styles.gridCardDesc, { color: colors.text.secondary }]}>
                Please use our platform lawfully and in a respectful manner.
              </Text>
            </View>
          </View>

          {/* Row 2 */}
          <View style={styles.gridRow}>
            {/* Card 3: Content & IP */}
            <View
              style={[
                styles.gridCard,
                {
                  backgroundColor: isLight ? '#FFFFFF' : '#0C0A16',
                  borderColor: isLight ? 'rgba(226, 232, 240, 0.9)' : 'rgba(255, 255, 255, 0.06)',
                },
              ]}
            >
              <View
                style={[
                  styles.gridIconBox,
                  isLight && { backgroundColor: 'rgba(139, 60, 247, 0.1)' },
                ]}
              >
                <FileText color="#C084FC" size={20} />
              </View>
              <Text style={[styles.gridCardTitle, { color: colors.text.primary }]}>
                Content & IP
              </Text>
              <Text style={[styles.gridCardDesc, { color: colors.text.secondary }]}>
                All content on Real Leveling is protected and cannot be misused or reproduced
                without permission.
              </Text>
            </View>

            {/* Card 4: Limitation of Liability */}
            <View
              style={[
                styles.gridCard,
                {
                  backgroundColor: isLight ? '#FFFFFF' : '#0C0A16',
                  borderColor: isLight ? 'rgba(226, 232, 240, 0.9)' : 'rgba(255, 255, 255, 0.06)',
                },
              ]}
            >
              <View
                style={[
                  styles.gridIconBox,
                  isLight && { backgroundColor: 'rgba(139, 60, 247, 0.1)' },
                ]}
              >
                <AlertTriangle color="#C084FC" size={20} />
              </View>
              <Text style={[styles.gridCardTitle, { color: colors.text.primary }]}>
                Limitation of Liability
              </Text>
              <Text style={[styles.gridCardDesc, { color: colors.text.secondary }]}>
                We are not liable for any indirect, incidental or consequential damages.
              </Text>
            </View>
          </View>
        </View>

        {/* ── Contact Us Section ── */}
        <View style={styles.contactHeaderRow}>
          <Text style={[styles.contactSectionTitle, { color: colors.text.primary }]}>
            Contact Us
          </Text>
          <View style={styles.paperPlaneContainer}>
            <Svg height={18} viewBox="0 0 36 18" width={36}>
              <Path
                d="M2 14 Q14 18 24 6"
                fill="none"
                opacity="0.6"
                stroke="#A855F7"
                strokeDasharray="2,3"
                strokeWidth="1.2"
              />
            </Svg>
            <Send color="#C084FC" size={16} />
          </View>
        </View>
        <Text style={[styles.contactSubtitle, { color: colors.text.muted }]}>
          For any terms-related inquiries, feel free to reach out:
        </Text>

        <View
          style={[
            styles.contactCard,
            {
              backgroundColor: isLight ? '#FFFFFF' : '#0C0A16',
              borderColor: isLight ? 'rgba(226, 232, 240, 0.9)' : 'rgba(255, 255, 255, 0.06)',
            },
          ]}
        >
          {/* Legal Email */}
          <TouchableOpacity
            activeOpacity={0.7}
            style={styles.contactRow}
            onPress={() => handleOpenEmail('rrounak495@gmail.com')}
          >
            <View style={styles.contactIconBox}>
              <Mail color="#A855F7" size={18} />
            </View>
            <View style={styles.contactTextBox}>
              <Text style={[styles.contactLabel, { color: colors.text.muted }]}>Legal Email</Text>
              <Text style={styles.contactValuePurple}>rrounak495@gmail.com</Text>
            </View>
            <ChevronRight color={colors.text.muted} size={18} />
          </TouchableOpacity>

          <View
            style={[
              styles.contactRowDivider,
              isLight && { backgroundColor: 'rgba(226, 232, 240, 0.8)' },
            ]}
          />

          {/* Support Email */}
          <TouchableOpacity
            activeOpacity={0.7}
            style={styles.contactRow}
            onPress={() => handleOpenEmail('reallevling@gmail.com')}
          >
            <View style={styles.contactIconBox}>
              <Mail color="#A855F7" size={18} />
            </View>
            <View style={styles.contactTextBox}>
              <Text style={[styles.contactLabel, { color: colors.text.muted }]}>Support Email</Text>
              <Text style={styles.contactValuePurple}>reallevling@gmail.com</Text>
            </View>
            <ChevronRight color={colors.text.muted} size={18} />
          </TouchableOpacity>

          <View
            style={[
              styles.contactRowDivider,
              isLight && { backgroundColor: 'rgba(226, 232, 240, 0.8)' },
            ]}
          />

          {/* Operations */}
          <TouchableOpacity
            activeOpacity={0.7}
            style={styles.contactRow}
            onPress={handleOpenLocation}
          >
            <View style={styles.contactIconBox}>
              <MapPin color="#A855F7" size={18} />
            </View>
            <View style={styles.contactTextBox}>
              <Text style={[styles.contactLabel, { color: colors.text.muted }]}>Operations</Text>
              <Text style={[styles.contactValueWhite, { color: colors.text.primary }]}>
                CBD Belapur, Maharashtra, India
              </Text>
            </View>
            <ChevronRight color={colors.text.muted} size={18} />
          </TouchableOpacity>
        </View>

        {/* ── Footer ── */}
        <View style={styles.footerContainer}>
          <Text style={[styles.footerText, { color: colors.text.muted }]}>
            © 2026 REAL LEVELING. All rights reserved.
          </Text>
        </View>
      </ScrollView>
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
  },
  backBtn: {
    padding: 6,
    marginLeft: -4,
  },
  headerTitle: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 18,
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
    padding: 16,
    marginBottom: 14,
  },
  heroTopRow: {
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
    lineHeight: 30,
    marginBottom: 4,
  },
  heroDescription: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 12,
    lineHeight: 16.5,
  },
  heroUnderline: {
    width: 32,
    height: 2.5,
    backgroundColor: '#8B3CF7',
    borderRadius: 2,
    marginVertical: 6,
  },
  heroTagline: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 11,
    lineHeight: 15,
  },
  docIllustrationWrapper: {
    width: 100,
    height: 114,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  docGlowBackground: {
    position: 'absolute',
    width: 96,
    height: 96,
    borderRadius: 48,
  },
  docGlowSecondary: {
    position: 'absolute',
    width: 76,
    height: 76,
    borderRadius: 38,
    top: 10,
    right: 4,
  },
  floatingBadgeScales: {
    position: 'absolute',
    top: 6,
    left: 2,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(67, 24, 116, 0.75)',
    borderWidth: 1,
    borderColor: 'rgba(192, 132, 252, 0.4)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  floatingBadgeShield: {
    position: 'absolute',
    top: 46,
    left: 0,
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
  floatingBadgeUsers: {
    position: 'absolute',
    top: 60,
    right: -2,
    width: 25,
    height: 25,
    borderRadius: 12.5,
    backgroundColor: 'rgba(67, 24, 116, 0.75)',
    borderWidth: 1,
    borderColor: 'rgba(192, 132, 252, 0.4)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  featuresRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 13,
    marginTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    flex: 1,
  },
  featureItemCenter: {
    flex: 1.08,
  },
  featureItemEnd: {
    flex: 1.1,
  },
  featureDivider: {
    width: 1,
    height: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  featureIconBox: {
    width: 26,
    height: 26,
    borderRadius: 7,
    backgroundColor: 'rgba(139, 60, 247, 0.22)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  featureText: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 10,
    color: '#FFFFFF',
    lineHeight: 13,
  },
  websiteBtnWrapper: {
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 16,
  },
  websiteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 16,
  },
  websiteBtnIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  websiteBtnTextBox: {
    flex: 1,
    marginRight: 8,
  },
  websiteBtnTitle: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 13.5,
    color: '#FFFFFF',
    letterSpacing: 0.2,
    marginBottom: 2,
    lineHeight: 18,
  },
  websiteBtnSubtitle: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 11,
    color: '#E9D5FF',
    opacity: 0.9,
    lineHeight: 15,
  },
  quoteCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    marginBottom: 22,
  },
  quoteContentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  quoteLeftCol: {
    flex: 1,
    paddingRight: 12,
  },
  quoteMark: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 24,
    color: '#A855F7',
    lineHeight: 22,
    marginBottom: 2,
  },
  quoteText: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 12.5,
    lineHeight: 18,
    fontStyle: 'italic',
  },
  quoteHighlight: {
    color: '#C084FC',
    fontWeight: 'bold',
    fontStyle: 'normal',
  },
  quoteBadgeContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 8,
  },
  scriptTextLine1: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 18,
    color: '#C084FC',
    lineHeight: 18,
    fontStyle: 'italic',
  },
  scriptTextLine2: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 22,
    color: '#E879F9',
    lineHeight: 22,
    fontStyle: 'italic',
  },
  scriptTextLine3: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 18,
    color: '#C084FC',
    lineHeight: 18,
    fontStyle: 'italic',
  },
  scriptUnderline: {
    width: 48,
    height: 2,
    backgroundColor: '#A855F7',
    borderRadius: 1,
    marginTop: 4,
  },
  highlightsHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  highlightsTitle: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 17,
    letterSpacing: 0.2,
  },
  notReplacementBadge: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  notReplacementText: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 11,
  },
  highlightsSubtitle: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 12.5,
    marginBottom: 14,
  },
  gridContainer: {
    gap: 10,
    marginBottom: 24,
  },
  gridRow: {
    flexDirection: 'row',
    gap: 10,
  },
  gridCard: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
  },
  gridIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: 'rgba(139, 60, 247, 0.16)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  gridCardTitle: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 13.5,
    marginBottom: 5,
  },
  gridCardDesc: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 11.5,
    lineHeight: 16.5,
  },
  contactHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  contactSectionTitle: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 17,
    letterSpacing: 0.2,
  },
  paperPlaneContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  contactSubtitle: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 12.5,
    marginBottom: 12,
  },
  contactCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 6,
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
  },
  contactRowDivider: {
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    marginHorizontal: 8,
  },
  footerContainer: {
    marginTop: 26,
    marginBottom: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerText: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 11.5,
  },
});
