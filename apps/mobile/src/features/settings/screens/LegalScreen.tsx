import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, ShieldCheck, CheckCircle2, ExternalLink } from 'lucide-react-native';
import {
  useLegalDocument,
  useLegalAcceptance,
  useAcceptLegalDocument,
} from '@/features/legal/hooks/useLegal';
import { PrivacyPolicyScreen } from '@/features/legal/screens/PrivacyPolicyScreen';
import { TermsScreen } from '@/features/legal/screens/TermsScreen';
import { colors, fontFamily, spacing, radius, useAppTheme } from '@/theme';

export function LegalScreen({
  title,
  documentType,
}: {
  title: string;
  documentType: 'privacy_policy' | 'terms_of_service';
}) {
  if (documentType === 'privacy_policy') {
    return <PrivacyPolicyScreen />;
  }

  if (documentType === 'terms_of_service') {
    return <TermsScreen />;
  }

  return <DynamicLegalScreen title={title} documentType={documentType} />;
}

function DynamicLegalScreen({
  title,
  documentType,
}: {
  title: string;
  documentType: 'privacy_policy' | 'terms_of_service';
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors: themeColors, isLight } = useAppTheme();

  const { data: document, isLoading, error, refetch } = useLegalDocument(documentType);
  const { data: acceptance } = useLegalAcceptance(document?.id || '');
  const { mutate: acceptDoc, isPending: isAccepting } = useAcceptLegalDocument();

  const handleAccept = () => {
    if (document?.id && document?.version) {
      acceptDoc({ documentId: document.id, version: document.version });
    }
  };

  // Basic markdown parser for headings
  const renderContent = (content: string) => {
    return content.split('\n\n').map((paragraph, index) => {
      if (paragraph.startsWith('## ')) {
        return (
          <Text
            key={index}
            style={[styles.heading, { color: isLight ? themeColors.text.primary : '#FFFFFF' }]}
          >
            {paragraph.replace('## ', '')}
          </Text>
        );
      }
      return (
        <Text
          key={index}
          style={[styles.paragraph, { color: isLight ? themeColors.text.secondary : '#9E9EB2' }]}
        >
          {paragraph}
        </Text>
      );
    });
  };

  return (
    <View
      style={[
        styles.container,
        {
          paddingBottom: insets.bottom,
          backgroundColor: isLight ? themeColors.bg.void : '#03030A',
        },
      ]}
    >
      <View
        style={[
          styles.header,
          {
            paddingTop: Math.max(insets.top, 20),
            backgroundColor: isLight ? themeColors.bg.void : '#03030A',
          },
        ]}
      >
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <ArrowLeft color={isLight ? themeColors.text.primary : '#FFFFFF'} size={24} />
        </TouchableOpacity>
        <Text
          style={[styles.headerTitle, { color: isLight ? themeColors.text.primary : '#FFFFFF' }]}
        >
          {title}
        </Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {isLoading ? (
          <View style={styles.centerContent}>
            <ActivityIndicator color={colors.purple.neon} size="large" />
          </View>
        ) : error ? (
          <View style={styles.centerContent}>
            <Text style={styles.errorText}>Failed to load document.</Text>
            <TouchableOpacity style={{ marginTop: 12 }} onPress={() => refetch()}>
              <Text style={{ color: colors.purple.neon, fontFamily: fontFamily.inter.semiBold }}>
                Retry
              </Text>
            </TouchableOpacity>
          </View>
        ) : document?.content ? (
          <>
            <View style={styles.metaCard}>
              <View style={styles.metaRow}>
                <ShieldCheck color={colors.purple.neon} size={20} />
                <Text style={styles.metaTitle}>Official Document</Text>
              </View>
              <Text style={styles.metaText}>Version {document.version}</Text>
              <Text style={styles.metaText}>
                Effective:{' '}
                {new Date(document.effective_at).toLocaleDateString(undefined, {
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric',
                })}
              </Text>
            </View>

            <TouchableOpacity
              style={styles.viewOnlineBtn}
              onPress={() => {
                Linking.openURL('https://realleveling.com/terms');
              }}
            >
              <ExternalLink color={colors.purple.neon} size={18} />
              <Text style={styles.viewOnlineText}>View Online</Text>
            </TouchableOpacity>

            <View style={styles.contentContainer}>{renderContent(document.content)}</View>

            {acceptance ? (
              <View style={styles.acceptedBanner}>
                <CheckCircle2 color={colors.semantic.success} size={20} />
                <Text style={styles.acceptedText}>
                  Accepted on {new Date(acceptance.accepted_at).toLocaleDateString()}
                </Text>
              </View>
            ) : (
              <TouchableOpacity
                disabled={isAccepting}
                style={[styles.acceptBtn, isAccepting && { opacity: 0.7 }]}
                onPress={handleAccept}
              >
                {isAccepting ? (
                  <ActivityIndicator color="#FFF" size="small" />
                ) : (
                  <Text style={styles.acceptBtnText}>I Accept</Text>
                )}
              </TouchableOpacity>
            )}
          </>
        ) : (
          <View style={styles.emptyState}>
            <ShieldCheck color={colors.text.muted} size={48} style={{ marginBottom: 16 }} />
            <Text style={styles.emptyTitle}>Document Unavailable</Text>
            <Text style={styles.emptySubtitle}>
              This legal document is currently being drafted and will be published before release.
            </Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg.void,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.screenHorizontal,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
    backgroundColor: colors.bg.surface,
  },
  backBtn: {
    padding: 8,
    marginLeft: -8,
  },
  headerTitle: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 20,
    color: colors.text.primary,
    letterSpacing: 1,
  },
  scrollContent: {
    padding: spacing.screenHorizontal,
    paddingTop: 24,
    paddingBottom: 40,
  },
  centerContent: {
    paddingTop: 100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorText: {
    color: colors.semantic.danger,
    fontFamily: fontFamily.inter.regular,
    fontSize: 16,
  },
  metaCard: {
    backgroundColor: colors.bg.surface,
    padding: 16,
    borderRadius: radius.xl,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  metaTitle: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 16,
    color: colors.text.primary,
  },
  metaText: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 13,
    color: colors.text.secondary,
    marginBottom: 4,
  },
  viewOnlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(139, 60, 247, 0.1)',
    paddingVertical: 12,
    borderRadius: radius.md,
    marginBottom: 24,
    gap: 8,
  },
  viewOnlineText: {
    color: colors.purple.neon,
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 15,
  },
  contentContainer: {
    marginBottom: 32,
  },
  heading: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 22,
    color: colors.purple[300],
    marginTop: 24,
    marginBottom: 12,
    letterSpacing: 0.5,
  },
  paragraph: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 15,
    color: colors.text.secondary,
    lineHeight: 24,
    marginBottom: 16,
  },
  acceptedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(52, 211, 153, 0.1)',
    padding: 16,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: 'rgba(52, 211, 153, 0.2)',
  },
  acceptedText: {
    fontFamily: fontFamily.inter.semiBold,
    color: colors.semantic.success,
    fontSize: 15,
  },
  acceptBtn: {
    backgroundColor: colors.purple.neon,
    paddingVertical: 16,
    borderRadius: radius.lg,
    alignItems: 'center',
  },
  acceptBtnText: {
    color: '#FFF',
    fontFamily: fontFamily.inter.bold,
    fontSize: 16,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 80,
  },
  emptyTitle: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 24,
    color: colors.text.primary,
    marginBottom: 12,
  },
  emptySubtitle: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 15,
    color: colors.text.secondary,
    textAlign: 'center',
    lineHeight: 22,
  },
  attributionCard: {
    marginTop: 24,
    padding: 16,
    borderRadius: radius.md,
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  attributionTitle: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 14,
    color: colors.text.primary,
    marginBottom: 6,
  },
  attributionText: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 12,
    color: colors.text.muted,
    lineHeight: 18,
  },
});
