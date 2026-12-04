import React from 'react';
import { StyleSheet, View, Text, Pressable, ActivityIndicator } from 'react-native';
import { Lock, Check } from 'lucide-react-native';
import Svg, { Path, Rect, Circle, G, LinearGradient, Defs, Stop } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { fontFamily } from '@/theme';
import { type MilestoneRewardItem, type UserMilestoneGrant } from '@/hooks/useInventoryRewards';

interface InventoryRewardCardProps {
  item: MilestoneRewardItem;
  milestoneGrant?: UserMilestoneGrant | null | undefined;
  currentLevel: number;
  onClaim?: (() => void) | undefined;
  isClaiming?: boolean | undefined;
}

// --------------------------------------------------------------------------
// 9 Crisp Fitness SVGs for the Grid
// --------------------------------------------------------------------------
function ShakerSvg({ color = '#818CF8' }: { color?: string }) {
  return (
    <Svg fill="none" height={52} viewBox="0 0 44 52" width={44}>
      <Defs>
        <LinearGradient id="shakerBody" x1="0%" x2="100%" y1="0%" y2="0%">
          <Stop offset="0%" stopColor="#25243C" />
          <Stop offset="50%" stopColor="#373556" />
          <Stop offset="100%" stopColor="#1E1C30" />
        </LinearGradient>
      </Defs>
      {/* Shaker Cap & Loop */}
      <Rect fill="#4B486F" height="6" rx="2" width="14" x="15" y="2" />
      <Path d="M22 2 L22 0" stroke="#6D689A" strokeWidth="2" />
      {/* Shaker Lid */}
      <Rect
        fill="#3D3A5D"
        height="8"
        rx="3"
        stroke="#5D578A"
        strokeWidth="1"
        width="26"
        x="9"
        y="8"
      />
      {/* Shaker Main Body */}
      <Path
        d="M11 16 L14 48 C14 50 16 51 18 51 L26 51 C28 51 30 50 30 48 L33 16 Z"
        fill="url(#shakerBody)"
        stroke="#534F7D"
        strokeWidth="1"
      />
      {/* Measurement Grooves */}
      <Path
        d="M19 26 L25 26 M19 32 L25 32 M19 38 L25 38"
        opacity={0.7}
        stroke={color}
        strokeLinecap="round"
        strokeWidth="1.4"
      />
    </Svg>
  );
}

function HoodieSvg({ color = '#38BDF8' }: { color?: string }) {
  return (
    <Svg fill="none" height={52} viewBox="0 0 48 52" width={48}>
      {/* Hood */}
      <Path d="M18 16 C18 6 30 6 30 16 Z" fill="#25243C" stroke="#534F7D" strokeWidth="1" />
      {/* Shoulders & Body */}
      <Path
        d="M14 16 L4 24 L8 34 L12 30 L12 50 L36 50 L36 30 L40 34 L44 24 L34 16 Z"
        fill="#2E2C48"
        stroke="#5D578A"
        strokeWidth="1"
      />
      {/* Kangaroo Pocket */}
      <Path
        d="M17 38 L31 38 L29 48 L19 48 Z"
        fill="#201E35"
        opacity={0.8}
        stroke={color}
        strokeWidth="1"
      />
      {/* Drawstrings */}
      <Path
        d="M21 16 L21 24 M27 16 L27 24"
        stroke={color}
        strokeLinecap="round"
        strokeWidth="1.2"
      />
    </Svg>
  );
}

function SmartwatchSvg({ color = '#F472B6' }: { color?: string }) {
  return (
    <Svg fill="none" height={52} viewBox="0 0 42 52" width={42}>
      {/* Top Strap */}
      <Rect
        fill="#282640"
        height="12"
        rx="2"
        stroke="#48446B"
        strokeWidth="1"
        width="14"
        x="14"
        y="2"
      />
      {/* Bottom Strap */}
      <Rect
        fill="#282640"
        height="12"
        rx="2"
        stroke="#48446B"
        strokeWidth="1"
        width="14"
        x="14"
        y="38"
      />
      {/* Watch Case */}
      <Rect
        fill="#1C1A30"
        height="28"
        rx="8"
        stroke="#5A5582"
        strokeWidth="1.2"
        width="26"
        x="8"
        y="12"
      />
      {/* Screen Display */}
      <Rect fill="#0C0A18" height="20" rx="5" width="18" x="12" y="16" />
      {/* Pulse / Heartbeat Line on Screen */}
      <Path
        d="M14 26 L17 26 L19 22 L21 30 L23 24 L25 27 L28 26"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.4"
      />
    </Svg>
  );
}

function DuffleBagSvg({ color = '#FBBF24' }: { color?: string }) {
  return (
    <Svg fill="none" height={46} viewBox="0 0 50 46" width={50}>
      {/* Handles */}
      <Path
        d="M18 18 C18 8 32 8 32 18"
        fill="none"
        stroke="#686392"
        strokeLinecap="round"
        strokeWidth="2"
      />
      {/* Main Duffle Body */}
      <Rect
        fill="#2B2945"
        height="24"
        rx="9"
        stroke="#58537E"
        strokeWidth="1"
        width="38"
        x="6"
        y="18"
      />
      {/* Side Caps */}
      <Path d="M6 18 C3 24 3 36 6 42" fill="none" stroke={color} strokeWidth="1.2" />
      <Path d="M44 18 C47 24 47 36 44 42" fill="none" stroke={color} strokeWidth="1.2" />
      {/* Front Zipper */}
      <Path d="M15 28 L35 28" stroke="#464268" strokeLinecap="round" strokeWidth="1.5" />
    </Svg>
  );
}

function YogaMatSvg({ color = '#34D399' }: { color?: string }) {
  return (
    <Svg fill="none" height={46} viewBox="0 0 50 46" width={50}>
      {/* Rolled Mat Cylinder */}
      <G transform="rotate(-15 25 23)">
        <Rect
          fill="#2A2846"
          height="18"
          rx="4"
          stroke="#575280"
          strokeWidth="1"
          width="30"
          x="10"
          y="14"
        />
        {/* Roll End Ellipse */}
        <Circle cx="10" cy="23" fill="#1F1D35" r="8" stroke={color} strokeWidth="1.2" />
        <Circle cx="10" cy="23" fill="#121020" r="4" />
        {/* Mat Straps */}
        <Rect
          fill="#4F4A75"
          height="20"
          rx="1"
          stroke={color}
          strokeWidth="0.8"
          width="3"
          x="20"
          y="13"
        />
        <Rect
          fill="#4F4A75"
          height="20"
          rx="1"
          stroke={color}
          strokeWidth="0.8"
          width="3"
          x="30"
          y="13"
        />
      </G>
    </Svg>
  );
}

function HeadphonesSvg({ color = '#60A5FA' }: { color?: string }) {
  return (
    <Svg fill="none" height={48} viewBox="0 0 46 48" width={46}>
      {/* Headband */}
      <Path
        d="M10 24 C10 10 36 10 36 24"
        fill="none"
        stroke="#56517D"
        strokeLinecap="round"
        strokeWidth="3"
      />
      {/* Left Ear Cushion */}
      <Rect
        fill="#24223A"
        height="18"
        rx="4"
        stroke={color}
        strokeWidth="1.2"
        width="8"
        x="6"
        y="24"
      />
      {/* Right Ear Cushion */}
      <Rect
        fill="#24223A"
        height="18"
        rx="4"
        stroke={color}
        strokeWidth="1.2"
        width="8"
        x="32"
        y="24"
      />
    </Svg>
  );
}

function VoucherSvg({ color = '#C084FC' }: { color?: string }) {
  return (
    <Svg fill="none" height={42} viewBox="0 0 48 42" width={48}>
      {/* Card Body */}
      <Rect
        fill="#26243E"
        height="28"
        rx="5"
        stroke="#56507E"
        strokeWidth="1"
        width="40"
        x="4"
        y="6"
      />
      {/* Chip / Emblem */}
      <Rect fill="#443F6B" height="7" rx="1.5" width="8" x="9" y="11" />
      {/* Star Badge */}
      <Circle cx="35" cy="20" fill="#1D1A33" r="6" stroke={color} strokeWidth="1" />
      <Path
        d="M35 17 L36 19 L38 19 L36.5 20.5 L37 22.5 L35 21.5 L33 22.5 L33.5 20.5 L32 19 L34 19 Z"
        fill={color}
      />
      {/* Bottom Numbers */}
      <Path d="M9 26 L23 26" stroke="#484370" strokeLinecap="round" strokeWidth="1.5" />
    </Svg>
  );
}

function TrophySvg({ color = '#F59E0B' }: { color?: string }) {
  return (
    <Svg fill="none" height={48} viewBox="0 0 46 48" width={46}>
      {/* Cup Body */}
      <Path
        d="M15 8 L31 8 C31 20 27 26 23 26 C19 26 15 20 15 8 Z"
        fill="#2E2C48"
        stroke="#635E8E"
        strokeWidth="1"
      />
      {/* Left Handle */}
      <Path d="M15 12 C10 12 10 20 15 20" fill="none" stroke={color} strokeWidth="1.5" />
      {/* Right Handle */}
      <Path d="M31 12 C36 12 36 20 31 20" fill="none" stroke={color} strokeWidth="1.5" />
      {/* Stem */}
      <Rect fill="#433F67" height="9" width="4" x="21" y="26" />
      {/* Base */}
      <Rect
        fill="#211F36"
        height="6"
        rx="2"
        stroke={color}
        strokeWidth="1"
        width="20"
        x="13"
        y="35"
      />
    </Svg>
  );
}

function MysteryBoxSvg({ color = '#A78BFA' }: { color?: string }) {
  return (
    <Svg fill="none" height={46} viewBox="0 0 46 46" width={46}>
      {/* Box Base */}
      <Rect
        fill="#272540"
        height="25"
        rx="3"
        stroke="#544E7E"
        strokeWidth="1"
        width="32"
        x="7"
        y="15"
      />
      {/* Box Lid */}
      <Rect
        fill="#3A375E"
        height="9"
        rx="2"
        stroke={color}
        strokeWidth="1"
        width="38"
        x="4"
        y="9"
      />
      {/* Question Mark on Front */}
      <Path
        d="M20 23 C20 21 21.5 19.5 23 19.5 C24.5 19.5 26 21 26 22.5 C26 24 24.5 25 23.5 26 L23.5 29"
        fill="none"
        stroke={color}
        strokeLinecap="round"
        strokeWidth="2"
      />
      <Circle cx="23.5" cy="33" fill={color} r="1.3" />
    </Svg>
  );
}

export function InventoryRewardCard({
  item,
  milestoneGrant,
  currentLevel,
  onClaim,
  isClaiming,
}: InventoryRewardCardProps) {
  const { t } = useTranslation();

  const isGrantedToUser = milestoneGrant?.item_id === item.id;
  const isEligible = currentLevel >= 20;
  const isUnlocked = isEligible && isGrantedToUser;
  const isClaimed = isUnlocked && milestoneGrant?.status === 'claimed';
  const isAvailableToClaim = isUnlocked && milestoneGrant?.status === 'available';

  // Category Configuration
  const getCategoryConfig = (cat: string) => {
    switch (cat.toUpperCase()) {
      case 'GEAR':
        return { label: 'GEAR', color: '#818CF8', component: <ShakerSvg color="#818CF8" /> };
      case 'APPAREL':
        return { label: 'APPAREL', color: '#38BDF8', component: <HoodieSvg color="#38BDF8" /> };
      case 'ACCESSORY':
        return {
          label: 'ACCESSORY',
          color: '#F472B6',
          component: <SmartwatchSvg color="#F472B6" />,
        };
      case 'BAGS':
        return { label: 'BAGS', color: '#FBBF24', component: <DuffleBagSvg color="#FBBF24" /> };
      case 'FITNESS':
        return { label: 'FITNESS', color: '#34D399', component: <YogaMatSvg color="#34D399" /> };
      case 'TECH':
        return { label: 'TECH', color: '#60A5FA', component: <HeadphonesSvg color="#60A5FA" /> };
      case 'REWARDS':
        return { label: 'REWARDS', color: '#C084FC', component: <VoucherSvg color="#C084FC" /> };
      case 'COLLECTIBLES':
        return {
          label: 'COLLECTIBLES',
          color: '#F59E0B',
          component: <TrophySvg color="#F59E0B" />,
        };
      case 'AND MORE':
      default:
        return {
          label: 'AND MORE',
          color: '#A78BFA',
          component: <MysteryBoxSvg color="#A78BFA" />,
        };
    }
  };

  const config = getCategoryConfig(item.category);

  return (
    <View
      style={[
        styles.card,
        isAvailableToClaim && styles.cardAvailable,
        isClaimed && styles.cardClaimed,
      ]}
    >
      {/* Top Graphic Area */}
      <View style={styles.graphicArea}>
        <View style={[styles.svgWrapper, !isUnlocked && styles.svgDimmed]}>{config.component}</View>

        {/* Locked State Overlay */}
        {!isUnlocked && (
          <View style={styles.lockedOverlay}>
            <View style={styles.lockBadge}>
              <Lock color="#FFFFFF" size={14} />
            </View>
            <Text style={styles.lockedText}>{t('inventorySection.locked', 'Locked')}</Text>
            <Text style={styles.unlockSubText}>
              {t('inventorySection.unlockAfterLevel20', 'Unlock after\nLevel 20')}
            </Text>
          </View>
        )}

        {/* Claimed Badge */}
        {isClaimed && (
          <View style={styles.claimedOverlay}>
            <View style={styles.claimedBadge}>
              <Check color="#FFFFFF" size={12} />
              <Text style={styles.claimedText}>{t('inventorySection.claimed', 'Claimed')}</Text>
            </View>
          </View>
        )}
      </View>

      {/* Item Name / Details when unlocked */}
      {isUnlocked && (
        <Text numberOfLines={1} style={styles.itemName}>
          {item.name}
        </Text>
      )}

      {/* Claim Button CTA when available to claim */}
      {isAvailableToClaim && onClaim && (
        <Pressable
          accessibilityLabel="Claim Reward"
          accessibilityRole="button"
          disabled={isClaiming}
          style={({ pressed }) => [styles.claimButton, pressed && styles.claimButtonPressed]}
          onPress={onClaim}
        >
          {isClaiming ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <Text style={styles.claimButtonText}>
              {t('inventorySection.claimReward', 'Claim Reward')}
            </Text>
          )}
        </Pressable>
      )}

      {/* Category Bottom Label Badge */}
      <Text style={[styles.categoryText, { color: config.color }]}>{config.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minHeight: 168,
    backgroundColor: '#0C0B1B',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingTop: 14,
    paddingBottom: 10,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'space-between',
    position: 'relative',
    overflow: 'hidden',
  },
  cardAvailable: {
    borderColor: '#A855F7',
    backgroundColor: '#16102D',
  },
  cardClaimed: {
    borderColor: 'rgba(16, 185, 129, 0.4)',
    backgroundColor: '#0F1A1C',
  },
  graphicArea: {
    width: '100%',
    height: 100,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  svgWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  svgDimmed: {
    opacity: 0.35,
  },
  lockedOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#1C1635',
    borderWidth: 1,
    borderColor: 'rgba(168, 85, 247, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  lockedText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontFamily: fontFamily.inter.bold,
    marginBottom: 2,
  },
  unlockSubText: {
    color: '#94A3B8',
    fontSize: 9.5,
    fontFamily: fontFamily.inter.regular,
    textAlign: 'center',
    lineHeight: 13,
  },
  claimedOverlay: {
    position: 'absolute',
    top: 4,
    right: 4,
  },
  claimedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#10B981',
    paddingVertical: 2,
    paddingHorizontal: 6,
    borderRadius: 10,
  },
  claimedText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontFamily: fontFamily.inter.bold,
  },
  itemName: {
    color: '#FFFFFF',
    fontSize: 11,
    fontFamily: fontFamily.inter.bold,
    textAlign: 'center',
    marginTop: 2,
    marginBottom: 4,
  },
  claimButton: {
    backgroundColor: '#8B5CF6',
    borderRadius: 8,
    paddingVertical: 5,
    paddingHorizontal: 8,
    width: '90%',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  claimButtonPressed: {
    opacity: 0.8,
    transform: [{ scale: 0.97 }],
  },
  claimButtonText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontFamily: fontFamily.inter.bold,
  },
  categoryText: {
    fontSize: 10,
    fontFamily: fontFamily.inter.bold,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
});
