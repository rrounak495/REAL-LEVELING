/**
 * src/features/legal/screens/PrivacyPolicyScreen.tsx
 *
 * Redesigned Privacy Policy Screen matching official product design.
 * Full Dynamic Theme support for Dark, Light, and System modes.
 */
import React, { useEffect, useState } from 'react';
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
import Svg, { Path, Defs, LinearGradient as SvgLinearGradient, Stop } from 'react-native-svg';
import {
  ArrowLeft,
  FileText,
  ExternalLink,
  ChevronRight,
  Link2,
  ShieldCheck,
  Lock,
  Mail,
  MapPin,
} from 'lucide-react-native';
import { useLegalDocument } from '@/features/legal/hooks/useLegal';
import { useTheme, fontFamily } from '@/theme';
import { useTranslation } from 'react-i18next';
import { adConsentService } from '@/services/ads/adConsentService';

export function PrivacyPolicyScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, isLight } = useTheme();
  const { t } = useTranslation();

  const { data: _document } = useLegalDocument('privacy_policy');
  const [privacyOptionsRequired, setPrivacyOptionsRequired] = useState(
    () => adConsentService.getState().privacyOptionsRequired,
  );

  useEffect(() => {
    const unsub = adConsentService.subscribe((s) => {
      setPrivacyOptionsRequired(s.privacyOptionsRequired);
    });
    return unsub;
  }, []);

  useEffect(() => {
    RNStatusBar.setHidden(true, 'fade');
    return () => {
      RNStatusBar.setHidden(false, 'fade');
    };
  }, []);

  const handleOpenWebsite = async () => {
    const privacyPolicyUrl = 'https://realleveling.com/privacy';
    try {
      await Linking.openURL(privacyPolicyUrl);
    } catch (err) {
      console.warn('Failed to open privacy policy URL', err);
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
          {t('legal.privacyTitle', 'Privacy Policy')}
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
        {/* ── Hero / Policy Card ── */}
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
              <Text style={[styles.heroTitle, { color: colors.text.primary }]}>Privacy Policy</Text>
              <Text style={[styles.heroDescription, { color: colors.text.secondary }]}>
                Your privacy is important to us. This policy explains how we collect, use, protect,
                and handle your information.
              </Text>
            </View>

            {/* Right Shield Emblem */}
            <View style={styles.shieldEmblemWrapper}>
              <View
                style={[
                  styles.shieldOrbBackground,
                  isLight && { backgroundColor: 'rgba(139, 60, 247, 0.1)' },
                ]}
              />
              <View
                style={[
                  styles.shieldOrbSecondary,
                  isLight && { backgroundColor: 'rgba(168, 85, 247, 0.15)' },
                ]}
              />
              <View style={styles.shieldContainer}>
                <Svg height={74} viewBox="0 0 64 74" width={64}>
                  <Defs>
                    <SvgLinearGradient id="shieldGrad" x1="0%" x2="100%" y1="0%" y2="100%">
                      <Stop offset="0%" stopColor="#A855F7" />
                      <Stop offset="50%" stopColor="#7C3AED" />
                      <Stop offset="100%" stopColor="#4C1D95" />
                    </SvgLinearGradient>
                  </Defs>
                  <Path
                    d="M32 4 L58 15 C58 48 32 68 32 68 C32 68 6 48 6 15 Z"
                    fill="url(#shieldGrad)"
                    stroke="rgba(216, 180, 254, 0.7)"
                    strokeWidth="1.8"
                  />
                </Svg>
                <View style={styles.shieldLockIcon}>
                  <Lock color="#FFFFFF" size={22} />
                </View>
              </View>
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
            {/* 1. Data Protected */}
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
                <ShieldCheck color="#C084FC" size={14} />
              </View>
              <Text
                numberOfLines={2}
                style={[styles.featureText, { color: isLight ? colors.text.primary : '#FFFFFF' }]}
              >
                Data{'\n'}Protected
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

            {/* 2. Strictly Private */}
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
                <Lock color="#C084FC" size={14} />
              </View>
              <Text
                numberOfLines={2}
                style={[styles.featureText, { color: isLight ? colors.text.primary : '#FFFFFF' }]}
              >
                Strictly{'\n'}Private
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

            {/* 3. User Control */}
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
                <FileText color="#C084FC" size={14} />
              </View>
              <Text
                numberOfLines={2}
                style={[styles.featureText, { color: isLight ? colors.text.primary : '#FFFFFF' }]}
              >
                User{'\n'}Control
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
            colors={['#7C3AED', '#5B21B6']}
            end={{ x: 1, y: 0 }}
            start={{ x: 0, y: 0 }}
            style={styles.websiteBtn}
          >
            <ExternalLink color="#FFFFFF" size={20} />
            <Text numberOfLines={2} style={styles.websiteBtnText}>
              Read Full Privacy Policy on{'\n'}Website
            </Text>
            <ChevronRight color="#FFFFFF" size={20} />
          </LinearGradient>
        </TouchableOpacity>

        {/* Helper text */}
        <TouchableOpacity
          activeOpacity={0.8}
          style={styles.helperTextRow}
          onPress={handleOpenWebsite}
        >
          <Link2 color={colors.text.muted} size={13} />
          <Text style={[styles.helperText, { color: colors.text.muted }]}>
            This will open the Privacy Policy on our website.
          </Text>
        </TouchableOpacity>

        {/* ── About This Policy ── */}
        <View style={styles.sectionHeaderRow}>
          <View style={styles.sectionAccentBar} />
          <Text style={[styles.sectionTitle, { color: colors.text.primary }]}>
            About This Policy
          </Text>
        </View>

        <Text style={[styles.aboutParagraph, { color: colors.text.secondary }]}>
          This Privacy Policy explains how REAL LEVELING collects, uses, discloses, and protects
          your personal information when you use our mobile application and website.
        </Text>

        <Text style={[styles.aboutParagraph, { marginTop: 12, color: colors.text.secondary }]}>
          By using our App, you agree to the collection and use of information in accordance with
          this policy.
        </Text>

        {/* ── "Your Privacy Matters" Card ── */}
        <View
          style={[
            styles.privacyMattersCard,
            {
              backgroundColor: isLight ? '#FFFFFF' : '#0C0A16',
              borderColor: isLight ? 'rgba(139, 60, 247, 0.25)' : 'rgba(139, 60, 247, 0.18)',
            },
          ]}
        >
          <View
            style={[
              styles.privacyMattersIconBox,
              isLight && { backgroundColor: 'rgba(139, 60, 247, 0.1)' },
            ]}
          >
            <ShieldCheck color="#C084FC" size={22} />
          </View>
          <View style={styles.privacyMattersTextBox}>
            <Text style={[styles.privacyMattersTitle, { color: colors.text.primary }]}>
              Your Privacy Matters
            </Text>
            <Text style={[styles.privacyMattersDesc, { color: colors.text.secondary }]}>
              We are committed to keeping your data safe, secure, and transparent.
            </Text>
          </View>
        </View>

        {privacyOptionsRequired && (
          <TouchableOpacity
            activeOpacity={0.8}
            style={[
              styles.privacyMattersCard,
              {
                marginTop: 0,
                backgroundColor: isLight ? '#FFFFFF' : '#0C0A16',
                borderColor: isLight ? 'rgba(139, 60, 247, 0.25)' : 'rgba(139, 60, 247, 0.28)',
              },
            ]}
            onPress={() => {
              void adConsentService.showPrivacyOptionsForm();
            }}
          >
            <View style={styles.privacyMattersTextBox}>
              <Text style={[styles.privacyMattersTitle, { color: colors.text.primary }]}>
                Ad Privacy Choices
              </Text>
              <Text style={[styles.privacyMattersDesc, { color: colors.text.secondary }]}>
                Manage personalized advertising consent settings.
              </Text>
            </View>
            <ChevronRight color={colors.text.muted} size={18} />
          </TouchableOpacity>
        )}

        {/* ── Contact Us Section ── */}
        <View style={styles.sectionHeaderRow}>
          <View style={styles.sectionAccentBar} />
          <Text style={[styles.sectionTitle, { color: colors.text.primary }]}>Contact Us</Text>
        </View>
        <Text style={[styles.contactSubtitle, { color: colors.text.muted }]}>
          For any privacy-related inquiries, feel free to reach out:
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
          {/* Privacy Email */}
          <TouchableOpacity
            activeOpacity={0.7}
            style={styles.contactRow}
            onPress={() => handleOpenEmail('rrounak495@gmail.com')}
          >
            <View style={styles.contactIconBox}>
              <Mail color="#A855F7" size={18} />
            </View>
            <View style={styles.contactTextBox}>
              <Text style={[styles.contactLabel, { color: colors.text.muted }]}>Privacy Email</Text>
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
    paddingRight: 12,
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
  shieldEmblemWrapper: {
    width: 80,
    height: 80,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  shieldOrbBackground: {
    position: 'absolute',
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: 'rgba(139, 60, 247, 0.12)',
  },
  shieldOrbSecondary: {
    position: 'absolute',
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: 'rgba(168, 85, 247, 0.18)',
    top: 5,
    left: 4,
  },
  shieldContainer: {
    width: 58,
    height: 68,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  shieldLockIcon: {
    position: 'absolute',
    top: 21,
    alignSelf: 'center',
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
    flex: 1.05,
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
  },
  websiteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 16,
  },
  websiteBtnText: {
    flex: 1,
    marginLeft: 12,
    marginRight: 8,
    fontFamily: fontFamily.inter.bold,
    fontSize: 14.5,
    color: '#FFFFFF',
    lineHeight: 18,
    letterSpacing: 0.2,
  },
  helperTextRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
    marginBottom: 22,
    gap: 5,
  },
  helperText: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 11.5,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionAccentBar: {
    width: 3.5,
    height: 17,
    backgroundColor: '#8B3CF7',
    borderRadius: 2,
    marginRight: 8,
  },
  sectionTitle: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 17,
    letterSpacing: 0.2,
  },
  aboutParagraph: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 13.5,
    lineHeight: 21,
  },
  privacyMattersCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    marginTop: 18,
    marginBottom: 22,
  },
  privacyMattersIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: 'rgba(139, 60, 247, 0.16)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  privacyMattersTextBox: {
    flex: 1,
  },
  privacyMattersTitle: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 14.5,
    marginBottom: 3,
  },
  privacyMattersDesc: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 12,
    lineHeight: 16.5,
  },
  contactSubtitle: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 13,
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
    marginTop: 28,
    marginBottom: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerText: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 11.5,
  },
});
