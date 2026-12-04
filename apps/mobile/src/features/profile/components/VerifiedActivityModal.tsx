/**
 * src/features/profile/components/VerifiedActivityModal.tsx
 *
 * Information sheet explaining verified hardware pedometer tracking,
 * distance estimation, active minutes calculation, permission status,
 * and user-controlled Tracking ON/OFF toggle.
 */
import React from 'react';
import {
  Modal,
  StyleSheet,
  View,
  Text,
  Pressable,
  ScrollView,
  Switch,
  ActivityIndicator,
} from 'react-native';
import {
  X,
  ShieldCheck,
  Footprints,
  Route,
  Timer,
  Dumbbell,
  AlertCircle,
  CheckCircle2,
  PauseCircle,
  Smartphone,
} from 'lucide-react-native';
import { useTheme, fontFamily } from '@theme';
import type { DiagnosticCode } from '@/features/fitness/services/PedometerTrackingService';

interface VerifiedActivityModalProps {
  visible: boolean;
  onClose: () => void;
  permissionStatus: 'granted' | 'denied' | 'undetermined' | 'unsupported';
  isSensorAvailable: boolean;
  isTrackingEnabled: boolean;
  diagnosticCode: DiagnosticCode;
  onRequestPermission: () => Promise<unknown>;
  onToggleTracking: (enabled: boolean) => Promise<unknown>;
}

export function VerifiedActivityModal({
  visible,
  onClose,
  permissionStatus,
  isSensorAvailable: _isSensorAvailable,
  isTrackingEnabled,
  diagnosticCode,
  onRequestPermission,
  onToggleTracking,
}: VerifiedActivityModalProps) {
  const { colors, isLight } = useTheme();
  const [isUpdatingToggle, setIsUpdatingToggle] = React.useState(false);

  const handleToggle = async (value: boolean) => {
    setIsUpdatingToggle(true);
    try {
      await onToggleTracking(value);
    } finally {
      setIsUpdatingToggle(false);
    }
  };

  // Render dynamic diagnostic banner
  const renderStatusBanner = () => {
    if (!isTrackingEnabled || diagnosticCode === 'tracking_off') {
      return (
        <View style={[styles.statusBanner, styles.bannerPaused]}>
          <PauseCircle color="#A855F7" size={20} />
          <View style={styles.bannerTextCol}>
            <Text style={[styles.bannerTitle, { color: '#C084FC' }]}>Tracking Paused</Text>
            <Text style={[styles.bannerSub, { color: colors.text.muted }]}>
              Step polling is turned off. Your previously recorded history is safely preserved.
            </Text>
          </View>
        </View>
      );
    }

    if (diagnosticCode === 'active') {
      return (
        <View style={[styles.statusBanner, styles.bannerActive]}>
          <CheckCircle2 color="#22C55E" size={20} />
          <View style={styles.bannerTextCol}>
            <Text style={[styles.bannerTitle, { color: '#22C55E' }]}>
              Hardware Sensor Connected
            </Text>
            <Text style={[styles.bannerSub, { color: colors.text.muted }]}>
              Live pedometer tracking and local midnight rollover active.
            </Text>
          </View>
        </View>
      );
    }

    if (diagnosticCode === 'native_module_missing') {
      return (
        <View style={[styles.statusBanner, styles.bannerNotice]}>
          <Smartphone color="#818CF8" size={20} />
          <View style={styles.bannerTextCol}>
            <Text style={[styles.bannerTitle, { color: '#818CF8' }]}>
              Native Dev Build Required
            </Text>
            <Text style={[styles.bannerSub, { color: colors.text.muted }]}>
              This client build does not include the native pedometer module (expo-sensors). Run a
              development build (npx expo run:android) to enable hardware sensor access.
            </Text>
          </View>
        </View>
      );
    }

    if (diagnosticCode === 'permission_required' || permissionStatus !== 'granted') {
      return (
        <View style={[styles.statusBanner, styles.bannerWarning]}>
          <AlertCircle color="#EAB308" size={20} />
          <View style={styles.bannerTextCol}>
            <Text style={[styles.bannerTitle, { color: '#EAB308' }]}>Permission Required</Text>
            <Text style={[styles.bannerSub, { color: colors.text.muted }]}>
              Physical Activity Recognition permission is needed to read your device’s step counter.
            </Text>
          </View>
        </View>
      );
    }

    if (diagnosticCode === 'hardware_missing') {
      return (
        <View style={[styles.statusBanner, styles.bannerError]}>
          <AlertCircle color="#EF4444" size={20} />
          <View style={styles.bannerTextCol}>
            <Text style={[styles.bannerTitle, { color: '#EF4444' }]}>Step Sensor Unavailable</Text>
            <Text style={[styles.bannerSub, { color: colors.text.muted }]}>
              This device hardware does not contain a step-counter sensor.
            </Text>
          </View>
        </View>
      );
    }

    return null;
  };

  return (
    <Modal transparent animationType="fade" visible={visible} onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

        <View
          style={[
            styles.modalCard,
            {
              backgroundColor: isLight ? '#FFFFFF' : '#14121F',
              borderColor: isLight ? 'rgba(0,0,0,0.1)' : 'rgba(168, 85, 247, 0.25)',
            },
          ]}
        >
          {/* Header */}
          <View style={styles.headerRow}>
            <View style={styles.headerLeft}>
              <View style={styles.shieldWrap}>
                <ShieldCheck color="#A855F7" size={18} />
              </View>
              <Text style={[styles.headerTitle, { color: colors.text.primary }]}>
                Verified Activity
              </Text>
            </View>

            <Pressable
              accessibilityLabel="Close info modal"
              hitSlop={12}
              style={[
                styles.closeButton,
                { backgroundColor: isLight ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.06)' },
              ]}
              onPress={onClose}
            >
              <X color={colors.text.muted} size={16} />
            </Pressable>
          </View>

          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* ── User Control: Tracking ON / OFF Toggle Card ───────────── */}
            <View
              style={[
                styles.toggleCard,
                {
                  backgroundColor: isLight ? '#F8FAFC' : 'rgba(255, 255, 255, 0.03)',
                  borderColor: isLight ? 'rgba(0,0,0,0.08)' : 'rgba(255, 255, 255, 0.08)',
                },
              ]}
            >
              <View style={styles.toggleInfo}>
                <Text style={[styles.toggleTitle, { color: colors.text.primary }]}>
                  Activity Tracking
                </Text>
                <Text style={[styles.toggleSubtitle, { color: colors.text.muted }]}>
                  {isTrackingEnabled
                    ? diagnosticCode === 'active'
                      ? 'Live hardware tracking active'
                      : 'Enabled — awaiting connection'
                    : 'Paused by user'}
                </Text>
              </View>

              <View style={styles.switchWrapper}>
                {isUpdatingToggle ? (
                  <ActivityIndicator color="#A855F7" size="small" />
                ) : (
                  <Switch
                    accessibilityLabel="Toggle Physical Activity Tracking"
                    thumbColor={isTrackingEnabled ? '#D76BF9' : '#8F90A6'}
                    trackColor={{ false: '#262235', true: '#9333EA' }}
                    value={isTrackingEnabled}
                    onValueChange={handleToggle}
                  />
                )}
              </View>
            </View>

            {/* Diagnostic Status Banner */}
            {renderStatusBanner()}

            {/* Grant Permission Button if needed */}
            {isTrackingEnabled &&
              diagnosticCode === 'permission_required' &&
              permissionStatus !== 'granted' && (
                <Pressable
                  accessibilityLabel="Grant Activity Recognition Permission"
                  accessibilityRole="button"
                  style={styles.permissionButton}
                  onPress={onRequestPermission}
                >
                  <Text style={styles.permissionButtonText}>Grant Activity Permission</Text>
                </Pressable>
              )}

            {/* Metric Explanations */}
            <View style={styles.metricsList}>
              {/* Workouts */}
              <View style={styles.metricItem}>
                <View
                  style={[styles.metricIconWrap, { backgroundColor: 'rgba(168, 85, 247, 0.15)' }]}
                >
                  <Dumbbell color="#A855F7" size={16} />
                </View>
                <View style={styles.metricTextCol}>
                  <Text style={[styles.metricTitle, { color: colors.text.primary }]}>
                    Workouts (Sessions)
                  </Text>
                  <Text style={[styles.metricDesc, { color: colors.text.muted }]}>
                    Count of verified workout sessions completed inside the app.
                  </Text>
                </View>
              </View>

              {/* Steps */}
              <View style={styles.metricItem}>
                <View
                  style={[styles.metricIconWrap, { backgroundColor: 'rgba(236, 72, 153, 0.15)' }]}
                >
                  <Footprints color="#EC4899" size={16} />
                </View>
                <View style={styles.metricTextCol}>
                  <Text style={[styles.metricTitle, { color: colors.text.primary }]}>
                    Steps (Total Steps)
                  </Text>
                  <Text style={[styles.metricDesc, { color: colors.text.muted }]}>
                    Read directly from your device’s hardware pedometer sensor. Resets automatically
                    at local midnight without losing historical records.
                  </Text>
                </View>
              </View>

              {/* Distance */}
              <View style={styles.metricItem}>
                <View
                  style={[styles.metricIconWrap, { backgroundColor: 'rgba(56, 189, 248, 0.15)' }]}
                >
                  <Route color="#38BDF8" size={16} />
                </View>
                <View style={styles.metricTextCol}>
                  <Text style={[styles.metricTitle, { color: colors.text.primary }]}>
                    Estimated Distance (Kilometers)
                  </Text>
                  <Text style={[styles.metricDesc, { color: colors.text.muted }]}>
                    Calculated from actual recorded steps using a calibrated human stride length
                    (76.2 cm per step). Never spoofed as GPS data.
                  </Text>
                </View>
              </View>

              {/* Active Minutes */}
              <View style={styles.metricItem}>
                <View
                  style={[styles.metricIconWrap, { backgroundColor: 'rgba(34, 197, 94, 0.15)' }]}
                >
                  <Timer color="#22C55E" size={16} />
                </View>
                <View style={styles.metricTextCol}>
                  <Text style={[styles.metricTitle, { color: colors.text.primary }]}>
                    Active Minutes (Total Minutes)
                  </Text>
                  <Text style={[styles.metricDesc, { color: colors.text.muted }]}>
                    Verified minutes from sustained brisk walking cadence (≥95 steps/min) and
                    completed workout sessions. Screen-on time is never counted as exercise.
                  </Text>
                </View>
              </View>
            </View>

            {/* Bottom Done Button */}
            <Pressable
              accessibilityLabel="Done"
              accessibilityRole="button"
              style={styles.doneButton}
              onPress={onClose}
            >
              <Text style={styles.doneButtonText}>Done</Text>
            </Pressable>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(5, 3, 15, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 400,
    maxHeight: '85%',
    borderRadius: 24,
    borderWidth: 1,
    padding: 20,
    gap: 16,
    shadowColor: '#A855F7',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 24,
    elevation: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  shieldWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: 'rgba(168, 85, 247, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 20,
    letterSpacing: 0.5,
  },
  closeButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    gap: 14,
    paddingBottom: 8,
  },
  toggleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
  toggleInfo: {
    flex: 1,
    paddingRight: 12,
  },
  toggleTitle: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 14,
    marginBottom: 2,
  },
  toggleSubtitle: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 11.5,
  },
  switchWrapper: {
    minWidth: 48,
    alignItems: 'flex-end',
  },
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  bannerActive: {
    backgroundColor: 'rgba(34, 197, 94, 0.1)',
    borderColor: 'rgba(34, 197, 94, 0.3)',
  },
  bannerPaused: {
    backgroundColor: 'rgba(168, 85, 247, 0.1)',
    borderColor: 'rgba(168, 85, 247, 0.3)',
  },
  bannerNotice: {
    backgroundColor: 'rgba(99, 102, 241, 0.1)',
    borderColor: 'rgba(99, 102, 241, 0.3)',
  },
  bannerWarning: {
    backgroundColor: 'rgba(234, 179, 8, 0.1)',
    borderColor: 'rgba(234, 179, 8, 0.3)',
  },
  bannerError: {
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderColor: 'rgba(239, 68, 68, 0.3)',
  },
  bannerTextCol: {
    flex: 1,
  },
  bannerTitle: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 13,
    marginBottom: 2,
  },
  bannerSub: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 11,
    lineHeight: 16,
  },
  permissionButton: {
    backgroundColor: '#9333EA',
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  permissionButtonText: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 13,
    color: '#FFFFFF',
  },
  metricsList: {
    gap: 12,
    marginTop: 4,
  },
  metricItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  metricIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  metricTextCol: {
    flex: 1,
  },
  metricTitle: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 13,
    marginBottom: 2,
  },
  metricDesc: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 11.5,
    lineHeight: 16,
  },
  doneButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  doneButtonText: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 14,
    color: '#FFFFFF',
  },
});
