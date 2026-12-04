import React, { useEffect, useState } from 'react';
import { Modal, View, Text, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
import Animated, { FadeIn, FadeOut, SlideInDown, SlideOutDown } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { DownloadCloud, Sparkles, RefreshCw, AlertCircle } from 'lucide-react-native';
import { fontFamily, useTheme } from '@/theme';
import { inAppUpdateService, type InAppUpdateUIState } from '@/services/updates/inAppUpdateService';

export function InAppUpdateModal() {
  const { isLight } = useTheme();
  const [state, setState] = useState<InAppUpdateUIState>(() => ({
    visible: false,
    mode: 'none',
    currentVersionLabel: '',
    newVersionLabel: '',
    releaseNotes: null,
    allowLater: true,
    isDownloading: false,
    downloadProgress: null,
    errorMessage: null,
  }));

  useEffect(() => {
    return inAppUpdateService.subscribe(setState);
  }, []);

  if (!state.visible) return null;

  const isCritical = state.mode === 'immediate' || state.mode === 'immediate_resume';
  const isReadyToInstall = state.mode === 'ready_to_install';

  const titleText = isReadyToInstall
    ? 'Update Ready to Install'
    : isCritical
      ? 'Critical Update Available'
      : 'Update Available';

  const primaryCtaLabel = isReadyToInstall
    ? 'Restart & Install'
    : state.isDownloading
      ? 'Downloading...'
      : 'Update Now';

  const progressPct =
    typeof state.downloadProgress === 'number' ? Math.round(state.downloadProgress * 100) : null;

  return (
    <Modal
      statusBarTranslucent
      transparent
      animationType="none"
      visible={state.visible}
      onRequestClose={() => {
        if (state.allowLater && !state.isDownloading) {
          inAppUpdateService.dismissForSession();
        }
      }}
    >
      <Animated.View
        entering={FadeIn.duration(220)}
        exiting={FadeOut.duration(180)}
        style={styles.backdrop}
      />

      <View pointerEvents="box-none" style={styles.container}>
        <Animated.View
          entering={SlideInDown.springify().damping(22).stiffness(180)}
          exiting={SlideOutDown.duration(180)}
          style={[styles.card, isLight && { backgroundColor: '#FFFFFF', borderColor: '#CBD5E1' }]}
        >
          {/* Icon + Header */}
          <View style={styles.headerRow}>
            <View style={[styles.iconBadge, isLight && { backgroundColor: '#EDE9FE' }]}>
              {isReadyToInstall ? (
                <RefreshCw color={isLight ? '#7138D4' : '#C084FC'} size={22} />
              ) : (
                <DownloadCloud color={isLight ? '#7138D4' : '#C084FC'} size={22} />
              )}
            </View>
            <View style={styles.headerTextCol}>
              <Text style={styles.eyebrow}>GOOGLE PLAY UPDATE</Text>
              <Text style={[styles.title, isLight && { color: '#172033' }]}>{titleText}</Text>
            </View>
          </View>

          {/* Version Comparison */}
          <View
            style={[
              styles.versionBox,
              isLight && { backgroundColor: '#F8FAFC', borderColor: '#E2E8F0' },
            ]}
          >
            <View style={styles.versionRow}>
              <Text style={[styles.versionLabel, isLight && { color: '#64748B' }]}>
                Current version
              </Text>
              <Text style={[styles.versionValue, isLight && { color: '#1E293B' }]}>
                {state.currentVersionLabel}
              </Text>
            </View>
            {state.newVersionLabel ? (
              <View style={[styles.versionRow, styles.versionRowDivider]}>
                <Text style={[styles.versionLabel, isLight && { color: '#64748B' }]}>
                  New version
                </Text>
                <Text style={[styles.newVersionValue, isLight && { color: '#7138D4' }]}>
                  {state.newVersionLabel}
                </Text>
              </View>
            ) : null}
          </View>

          {/* Release Notes */}
          {state.releaseNotes ? (
            <View
              style={[
                styles.notesBox,
                isLight && { backgroundColor: '#F5F3FF', borderColor: '#DDD6FE' },
              ]}
            >
              <View style={styles.notesHeader}>
                <Sparkles color="#A855F7" size={14} />
                <Text style={[styles.notesTitle, isLight && { color: '#5B21B6' }]}>
                  What&apos;s New
                </Text>
              </View>
              <Text style={[styles.notesBody, isLight && { color: '#475569' }]}>
                {state.releaseNotes}
              </Text>
            </View>
          ) : (
            <Text style={[styles.subtitle, isLight && { color: '#536174' }]}>
              {isReadyToInstall
                ? 'The latest update has finished downloading. Restart Real Leveling to apply it.'
                : 'A new version of Real Leveling is ready on Google Play with stability and performance improvements.'}
            </Text>
          )}

          {/* Download Progress */}
          {state.isDownloading && (
            <View style={styles.progressSection}>
              <View style={styles.progressHeader}>
                <ActivityIndicator color="#A855F7" size="small" />
                <Text style={[styles.progressText, isLight && { color: '#475569' }]}>
                  Downloading update{progressPct !== null ? ` (${progressPct}%)` : '...'}
                </Text>
              </View>
              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    { width: `${progressPct !== null ? Math.max(8, progressPct) : 35}%` },
                  ]}
                />
              </View>
            </View>
          )}

          {/* Inline Error */}
          {state.errorMessage ? (
            <View style={styles.errorBox}>
              <AlertCircle color="#F87171" size={16} />
              <Text style={styles.errorText}>{state.errorMessage}</Text>
            </View>
          ) : null}

          {/* Action Buttons */}
          <View style={styles.actionsRow}>
            {state.allowLater && !state.isDownloading && (
              <Pressable
                accessibilityLabel="Later"
                accessibilityRole="button"
                style={[
                  styles.laterBtn,
                  isLight && { backgroundColor: '#F1F5F9', borderColor: '#CBD5E1' },
                ]}
                onPress={() => inAppUpdateService.dismissForSession()}
              >
                <Text style={[styles.laterBtnText, isLight && { color: '#475569' }]}>Later</Text>
              </Pressable>
            )}

            <Pressable
              accessibilityLabel={primaryCtaLabel}
              accessibilityRole="button"
              disabled={state.isDownloading}
              style={[styles.updateBtnWrapper, state.isDownloading && { opacity: 0.7 }]}
              onPress={() => {
                void inAppUpdateService.startUpdateFlow();
              }}
            >
              <LinearGradient
                colors={['#8B3CF7', '#6366F1']}
                end={{ x: 1, y: 0.5 }}
                start={{ x: 0, y: 0.5 }}
                style={styles.updateBtnGradient}
              >
                <Text style={styles.updateBtnText}>{primaryCtaLabel}</Text>
              </LinearGradient>
            </Pressable>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(2, 4, 14, 0.82)',
  },
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: '#0B1022',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.35)',
    padding: 22,
    shadowColor: '#8B3CF7',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 24,
    elevation: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 12,
  },
  iconBadge: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: 'rgba(139, 60, 247, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(168, 85, 247, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextCol: {
    flex: 1,
  },
  eyebrow: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 10.5,
    color: '#A855F7',
    letterSpacing: 1.4,
    marginBottom: 2,
  },
  title: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 19,
    color: '#FFFFFF',
  },
  versionBox: {
    backgroundColor: '#111833',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 14,
  },
  versionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  versionRowDivider: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(148, 163, 184, 0.12)',
    marginTop: 4,
    paddingTop: 8,
  },
  versionLabel: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 13,
    color: '#94A3B8',
  },
  versionValue: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 13,
    color: '#E2E8F0',
  },
  newVersionValue: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 13,
    color: '#C084FC',
  },
  notesBox: {
    backgroundColor: 'rgba(139, 60, 247, 0.1)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(139, 60, 247, 0.25)',
    padding: 12,
    marginBottom: 16,
  },
  notesHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  notesTitle: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 12.5,
    color: '#E9D5FF',
  },
  notesBody: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 13,
    lineHeight: 19,
    color: '#CBD5E1',
  },
  subtitle: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 13.5,
    lineHeight: 20,
    color: '#94A3B8',
    marginBottom: 16,
  },
  progressSection: {
    marginBottom: 16,
  },
  progressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  progressText: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 12.5,
    color: '#CBD5E1',
  },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(148, 163, 184, 0.2)',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#8B3CF7',
    borderRadius: 3,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 14,
  },
  errorText: {
    flex: 1,
    fontFamily: fontFamily.inter.regular,
    fontSize: 12.5,
    color: '#FCA5A5',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
  },
  laterBtn: {
    flex: 1,
    height: 46,
    borderRadius: 14,
    backgroundColor: '#151B34',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  laterBtnText: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 14,
    color: '#CBD5E1',
  },
  updateBtnWrapper: {
    flex: 1.4,
    height: 46,
    borderRadius: 14,
    overflow: 'hidden',
  },
  updateBtnGradient: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  updateBtnText: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 14.5,
    color: '#FFFFFF',
  },
});
