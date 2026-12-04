import React from 'react';
import { StyleSheet, View, Text } from 'react-native';
import Svg, { Path, Rect, Defs, LinearGradient, Stop } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { fontFamily, useTheme } from '@/theme';
import {
  getBatchForLevel,
  getNextBatchForLevel,
} from '@/features/inventory/constants/batchDefinitions';

interface InventoryMilestoneProgressCardProps {
  currentLevel: number;
}

export function InventoryMilestoneProgressCard({
  currentLevel,
}: InventoryMilestoneProgressCardProps) {
  const { t } = useTranslation();
  const { isLight } = useTheme();

  const currentBatch = getBatchForLevel(currentLevel);
  const nextBatch = getNextBatchForLevel(currentLevel);

  // Target level & title for next reward batch
  const targetLevel = nextBatch ? nextBatch.minLevel : currentLevel;
  const targetBatchCode = nextBatch ? nextBatch.code : currentBatch.code;
  const targetBatchTitle = nextBatch ? nextBatch.title : currentBatch.title;

  // Calculate 5-step progress dots
  const span =
    currentBatch.maxLevel !== null ? currentBatch.maxLevel - currentBatch.minLevel + 1 : 10;
  const progressRatio =
    currentBatch.maxLevel !== null
      ? Math.min(1, Math.max(0, (currentLevel - currentBatch.minLevel + 1) / span))
      : 1;
  const activeDotCount = Math.min(5, Math.max(1, Math.round(progressRatio * 4) + 1));

  return (
    <View
      style={[
        styles.card,
        isLight && {
          backgroundColor: '#FFFFFF',
          borderColor: '#E2E6EF',
          shadowColor: 'rgba(0,0,0,0.06)',
        },
      ]}
    >
      {/* 1. Left Graphic: 3D Rising Bar Chart + Upward Glowing Arrow */}
      <View
        style={[
          styles.chartIconContainer,
          isLight && { backgroundColor: '#EDE9FE', borderColor: '#E2E6EF' },
        ]}
      >
        <Svg fill="none" height={42} viewBox="0 0 42 42" width={42}>
          <Defs>
            <LinearGradient id="chartBarGrad" x1="0%" x2="0%" y1="0%" y2="100%">
              <Stop offset="0%" stopColor="#38BDF8" stopOpacity="1" />
              <Stop offset="100%" stopColor="#818CF8" stopOpacity="0.8" />
            </LinearGradient>
            <LinearGradient id="arrowGrad" x1="0%" x2="100%" y1="100%" y2="0%">
              <Stop offset="0%" stopColor="#C084FC" stopOpacity="1" />
              <Stop offset="100%" stopColor="#F43F5E" stopOpacity="1" />
            </LinearGradient>
          </Defs>

          {/* Bar 1 */}
          <Rect fill="url(#chartBarGrad)" height="10" rx="1.5" width="4.5" x="5" y="27" />
          {/* Bar 2 */}
          <Rect fill="url(#chartBarGrad)" height="16" rx="1.5" width="4.5" x="12" y="21" />
          {/* Bar 3 */}
          <Rect fill="url(#chartBarGrad)" height="23" rx="1.5" width="4.5" x="19" y="14" />
          {/* Bar 4 */}
          <Rect fill="url(#chartBarGrad)" height="30" rx="1.5" width="4.5" x="26" y="7" />

          {/* Rising Arrow Curve */}
          <Path
            d="M 5 25 Q 16 20 28 6"
            fill="none"
            stroke="url(#arrowGrad)"
            strokeLinecap="round"
            strokeWidth="2.5"
          />
          {/* Arrow Head */}
          <Path
            d="M 21 6 L 28 6 L 28 13"
            fill="none"
            stroke="url(#arrowGrad)"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2.5"
          />
        </Svg>
      </View>

      {/* 2. Middle Text & 5-Step Stepper Track */}
      <View style={styles.middleSection}>
        <Text numberOfLines={1} style={[styles.title, isLight && { color: '#172033' }]}>
          {nextBatch ? (
            <>
              {t('inventorySection.reachLevel', 'Reach Level {{level}}', {
                level: targetLevel,
              })}{' '}
              <Text style={styles.titleHighlight}>
                ({targetBatchCode} - {targetBatchTitle})
              </Text>
            </>
          ) : (
            <Text style={styles.titleHighlight}>
              {t('inventorySection.maxRank', 'Max Rank Reached ({{code}} - {{title}})', {
                code: targetBatchCode,
                title: targetBatchTitle,
              })}
            </Text>
          )}
        </Text>

        <Text style={styles.subtitle}>
          {t(
            'inventorySection.receiveSurpriseItem',
            'and receive a surprise item\nfrom your inventory!',
          )}
        </Text>

        {/* Stepper Track */}
        <View style={styles.stepperContainer}>
          <View style={styles.stepperLine} />
          <View style={styles.nodesRow}>
            {[1, 2, 3, 4, 5].map((step) => {
              const isReached = step <= activeDotCount;
              return (
                <View
                  key={`dot-${step}`}
                  style={[styles.nodeCircle, isReached && styles.nodeCircleReached]}
                >
                  {isReached && <View style={styles.nodeInnerDot} />}
                </View>
              );
            })}
          </View>
        </View>
      </View>

      {/* 3. Right Motto Column */}
      <View style={styles.mottoContainer}>
        <Text style={styles.mottoText}>CONSISTENT</Text>
        <Text style={styles.mottoText}>ACTIONS</Text>
        <Text style={[styles.mottoText, styles.mottoHighlight]}>EXTRA REWARDS</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#0E0C22',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(168, 85, 247, 0.28)',
    paddingVertical: 14,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  chartIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: '#1E1538',
    borderWidth: 1,
    borderColor: 'rgba(168, 85, 247, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  middleSection: {
    flex: 1,
    justifyContent: 'center',
    paddingRight: 6,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontFamily: fontFamily.inter.bold,
    lineHeight: 16,
  },
  titleHighlight: {
    color: '#C084FC',
  },
  subtitle: {
    color: '#CBD5E1',
    fontSize: 11,
    fontFamily: fontFamily.inter.regular,
    lineHeight: 14,
    marginTop: 2,
    marginBottom: 8,
  },
  stepperContainer: {
    position: 'relative',
    height: 12,
    justifyContent: 'center',
    width: '100%',
    paddingRight: 12,
  },
  stepperLine: {
    position: 'absolute',
    left: 4,
    right: 16,
    height: 1.5,
    backgroundColor: 'rgba(168, 85, 247, 0.25)',
  },
  nodesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
    paddingRight: 12,
  },
  nodeCircle: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: '#1E1538',
    borderWidth: 1,
    borderColor: 'rgba(168, 85, 247, 0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  nodeCircleReached: {
    backgroundColor: '#C084FC',
    borderColor: '#E879F9',
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  nodeInnerDot: {
    width: 3.5,
    height: 3.5,
    borderRadius: 2,
    backgroundColor: '#FFFFFF',
  },
  mottoContainer: {
    alignItems: 'flex-end',
    justifyContent: 'center',
    paddingLeft: 4,
  },
  mottoText: {
    color: '#C084FC',
    fontSize: 9,
    fontFamily: fontFamily.inter.bold,
    letterSpacing: 0.6,
    lineHeight: 12,
    textAlign: 'right',
  },
  mottoHighlight: {
    color: '#E879F9',
  },
});
