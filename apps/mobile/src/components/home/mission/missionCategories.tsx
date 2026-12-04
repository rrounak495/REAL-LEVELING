import React from 'react';
import Svg, { Path, Circle, Rect, G } from 'react-native-svg';
import type { Mission } from '@/types/mission.types';

export type CompulsoryCategoryType = 'FITNESS' | 'HYDRATION' | 'DEEP_WORK' | 'MINDFULNESS';

export interface CompulsoryCategoryConfig {
  readonly type: CompulsoryCategoryType;
  readonly title: string;
  readonly accentColor: string;
  readonly iconBg: string;
  readonly borderColor: string;
  readonly order: number;
}

export const COMPULSORY_CONFIGS: Record<CompulsoryCategoryType, CompulsoryCategoryConfig> = {
  FITNESS: {
    type: 'FITNESS',
    title: 'Fitness',
    accentColor: '#A855F7',
    iconBg: 'rgba(168, 85, 247, 0.12)',
    borderColor: 'rgba(168, 85, 247, 0.35)',
    order: 1,
  },
  HYDRATION: {
    type: 'HYDRATION',
    title: 'Hydration',
    accentColor: '#06B6D4',
    iconBg: 'rgba(6, 182, 212, 0.12)',
    borderColor: 'rgba(6, 182, 212, 0.35)',
    order: 2,
  },
  DEEP_WORK: {
    type: 'DEEP_WORK',
    title: 'Deep Work',
    accentColor: '#3B82F6',
    iconBg: 'rgba(59, 130, 246, 0.12)',
    borderColor: 'rgba(59, 130, 246, 0.35)',
    order: 3,
  },
  MINDFULNESS: {
    type: 'MINDFULNESS',
    title: 'Mindfulness & Recovery',
    accentColor: '#EC4899',
    iconBg: 'rgba(236, 72, 153, 0.12)',
    borderColor: 'rgba(236, 72, 153, 0.35)',
    order: 4,
  },
};

export const COMPULSORY_CATEGORY_ORDER: Record<CompulsoryCategoryType, number> = {
  FITNESS: 1,
  HYDRATION: 2,
  DEEP_WORK: 3,
  MINDFULNESS: 4,
};

/**
 * Robust Category Resolver
 * Ensures every daily challenge task is matched strictly to one of the 4 fixed categories.
 */
export function resolveCompulsoryCategory(mission: Mission): CompulsoryCategoryType {
  const rawCat = (mission.category || mission.metadata?.category || '').toUpperCase().trim();

  // 1. Direct Category Match from Database Catalog
  if (
    rawCat === 'FITNESS' ||
    rawCat === 'GYM' ||
    rawCat.includes('FIT') ||
    rawCat.includes('WORKOUT') ||
    rawCat.includes('EXERCISE')
  ) {
    return 'FITNESS';
  }
  if (rawCat === 'HYDRATION' || rawCat.includes('HYDRAT') || rawCat.includes('WATER')) {
    return 'HYDRATION';
  }
  if (
    rawCat === 'DEEP_WORK' ||
    rawCat.includes('DEEP') ||
    rawCat.includes('WORK') ||
    rawCat.includes('FOCUS') ||
    rawCat.includes('STUDY')
  ) {
    return 'DEEP_WORK';
  }
  if (
    rawCat === 'MINDFULNESS' ||
    rawCat === 'RECOVERY' ||
    rawCat.includes('MIND') ||
    rawCat.includes('RECOVER') ||
    rawCat.includes('MEDITAT') ||
    rawCat.includes('REST')
  ) {
    return 'MINDFULNESS';
  }

  // 2. ID-based matching
  const id = (mission.id || '').toLowerCase();
  if (
    id.includes('fitness') ||
    id.includes('workout') ||
    id.includes('gym') ||
    id.includes('run')
  ) {
    return 'FITNESS';
  }
  if (id.includes('hydration') || id.includes('water')) {
    return 'HYDRATION';
  }
  if (id.includes('deep_work') || id.includes('focus') || id.includes('study')) {
    return 'DEEP_WORK';
  }
  if (
    id.includes('mindfulness') ||
    id.includes('recovery') ||
    id.includes('meditat') ||
    id.includes('sleep')
  ) {
    return 'MINDFULNESS';
  }

  // 3. Fallback by sort_order (Checked before heuristic text to avoid keyword collisions)
  const missionRecord = mission as unknown as Record<string, unknown>;
  const metadataRecord = (mission.metadata || {}) as Record<string, unknown>;
  const sortOrder = Number(missionRecord.sort_order ?? metadataRecord.sort_order);
  if (sortOrder === 1) return 'FITNESS';
  if (sortOrder === 2) return 'HYDRATION';
  if (sortOrder === 3) return 'DEEP_WORK';
  if (sortOrder === 4) return 'MINDFULNESS';

  // 4. Text content matching (Heuristic fallback)
  const text = `${mission.title || ''} ${mission.description || ''}`.toLowerCase();
  if (
    text.includes('squat') ||
    text.includes('push-up') ||
    text.includes('pushup') ||
    text.includes('sit-up') ||
    text.includes('lunge') ||
    text.includes('walk') ||
    text.includes('run') ||
    text.includes('jog') ||
    text.includes('burpee') ||
    text.includes('plank') ||
    text.includes('reps') ||
    text.includes('rounds') ||
    text.includes('workout') ||
    text.includes('mobility') ||
    text.includes('cardio') ||
    text.includes('stamina')
  ) {
    return 'FITNESS';
  }
  if (
    text.includes('water') ||
    text.includes('drink') ||
    text.includes('hydrate') ||
    text.includes('hydration') ||
    text.includes('thirst') ||
    text.includes('bottle') ||
    text.includes('cup') ||
    text.includes('glass') ||
    text.includes('fluid') ||
    text.includes('500ml')
  ) {
    return 'HYDRATION';
  }
  if (
    text.includes('deep work') ||
    text.includes('focus') ||
    text.includes('sprint') ||
    text.includes('notifications off') ||
    text.includes('phone in another room') ||
    text.includes('uninterrupted') ||
    text.includes('distraction') ||
    text.includes('top task') ||
    text.includes('ritual') ||
    text.includes('study')
  ) {
    return 'DEEP_WORK';
  }
  if (
    text.includes('breath') ||
    text.includes('sensory reset') ||
    text.includes('mindful') ||
    text.includes('meditat') ||
    text.includes('screen break') ||
    text.includes('rest') ||
    text.includes('body scan') ||
    text.includes('small win') ||
    text.includes('gratitude') ||
    text.includes('relax') ||
    text.includes('recovery')
  ) {
    return 'MINDFULNESS';
  }

  return 'FITNESS';
}

function cleanPrefix(text: string): string {
  return text
    .replace(
      /^(Fitness|Hydration|Deep Work|Mindfulness & Recovery|Mindfulness|Recovery)(\s*[—–-][^:]+:\s*|:\s*)/i,
      '',
    )
    .trim();
}

/**
 * Extracts clean, non-duplicated instruction text for the card body.
 */
export function getInstructionText(mission: Mission, categoryTitle: string): string {
  const desc = (mission.description || '').trim();
  const title = (mission.title || '').trim();

  // If description exists and is meaningful
  if (desc && desc.toLowerCase() !== categoryTitle.toLowerCase()) {
    return cleanPrefix(desc);
  }

  if (title && title.toLowerCase() !== categoryTitle.toLowerCase()) {
    return cleanPrefix(title);
  }

  return 'Complete today’s challenge';
}

// ── Vector SVG Category Icons ────────────────────────────────────────────────

export function FitnessIcon({ color = '#A855F7', size = 26 }: { color?: string; size?: number }) {
  return (
    <Svg fill="none" height={size} viewBox="0 0 24 24" width={size}>
      <G origin="12, 12" rotation={-30}>
        {/* Layer 1: Diffuse Neon Glow */}
        <Path
          d="M 2.2 12 L 21.8 12"
          stroke={color}
          strokeLinecap="round"
          strokeOpacity={0.35}
          strokeWidth={4.2}
        />
        <Rect
          fill="none"
          height={8.0}
          rx={1.1}
          stroke={color}
          strokeOpacity={0.35}
          strokeWidth={4.0}
          width={2.2}
          x={3.8}
          y={8.0}
        />
        <Rect
          fill="none"
          height={12.4}
          rx={1.1}
          stroke={color}
          strokeOpacity={0.35}
          strokeWidth={4.0}
          width={2.2}
          x={7.0}
          y={5.8}
        />
        <Rect
          fill="none"
          height={12.4}
          rx={1.1}
          stroke={color}
          strokeOpacity={0.35}
          strokeWidth={4.0}
          width={2.2}
          x={14.8}
          y={5.8}
        />
        <Rect
          fill="none"
          height={8.0}
          rx={1.1}
          stroke={color}
          strokeOpacity={0.35}
          strokeWidth={4.0}
          width={2.2}
          x={18.0}
          y={8.0}
        />

        {/* Layer 2: Inner Neon Bloom */}
        <Path
          d="M 2.2 12 L 21.8 12"
          stroke="#C084FC"
          strokeLinecap="round"
          strokeOpacity={0.6}
          strokeWidth={2.6}
        />
        <Rect
          fill="none"
          height={8.0}
          rx={1.1}
          stroke="#C084FC"
          strokeOpacity={0.6}
          strokeWidth={2.4}
          width={2.2}
          x={3.8}
          y={8.0}
        />
        <Rect
          fill="none"
          height={12.4}
          rx={1.1}
          stroke="#C084FC"
          strokeOpacity={0.6}
          strokeWidth={2.4}
          width={2.2}
          x={7.0}
          y={5.8}
        />
        <Rect
          fill="none"
          height={12.4}
          rx={1.1}
          stroke="#C084FC"
          strokeOpacity={0.6}
          strokeWidth={2.4}
          width={2.2}
          x={14.8}
          y={5.8}
        />
        <Rect
          fill="none"
          height={8.0}
          rx={1.1}
          stroke="#C084FC"
          strokeOpacity={0.6}
          strokeWidth={2.4}
          width={2.2}
          x={18.0}
          y={8.0}
        />

        {/* Layer 3: Crisp Bright Neon Core */}
        <Path d="M 2.2 12 L 4.0 12" stroke="#E9D5FF" strokeLinecap="round" strokeWidth={1.6} />
        <Path d="M 6.0 12 L 7.2 12" stroke="#E9D5FF" strokeWidth={1.6} />
        <Path d="M 9.2 12 L 14.8 12" stroke="#E9D5FF" strokeLinecap="round" strokeWidth={1.6} />
        <Path d="M 16.8 12 L 18.0 12" stroke="#E9D5FF" strokeWidth={1.6} />
        <Path d="M 20.0 12 L 21.8 12" stroke="#E9D5FF" strokeLinecap="round" strokeWidth={1.6} />

        <Rect
          fill="none"
          height={8.0}
          rx={1.1}
          stroke="#E9D5FF"
          strokeWidth={1.5}
          width={2.2}
          x={3.8}
          y={8.0}
        />
        <Rect
          fill="none"
          height={12.4}
          rx={1.1}
          stroke="#E9D5FF"
          strokeWidth={1.5}
          width={2.2}
          x={7.0}
          y={5.8}
        />
        <Rect
          fill="none"
          height={12.4}
          rx={1.1}
          stroke="#E9D5FF"
          strokeWidth={1.5}
          width={2.2}
          x={14.8}
          y={5.8}
        />
        <Rect
          fill="none"
          height={8.0}
          rx={1.1}
          stroke="#E9D5FF"
          strokeWidth={1.5}
          width={2.2}
          x={18.0}
          y={8.0}
        />
      </G>
    </Svg>
  );
}

export function HydrationIcon({ color = '#06B6D4', size = 26 }: { color?: string; size?: number }) {
  return (
    <Svg fill="none" height={size} viewBox="0 0 24 24" width={size}>
      {/* Droplet Body with Translucent Fill */}
      <Path
        d="M12 2.5C12 2.5 5 10.5 5 15C5 18.87 8.13 22 12 22C15.87 22 19 18.87 19 15C19 10.5 12 2.5 12 2.5Z"
        fill={color}
        fillOpacity={0.2}
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
      />
      {/* Inner Droplet Specular Reflection */}
      <Path
        d="M9 13C9 10.5 10.5 8.5 11.5 7.5"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.8"
      />
    </Svg>
  );
}

export function DeepWorkIcon({ color = '#3B82F6', size = 26 }: { color?: string; size?: number }) {
  return (
    <Svg fill="none" height={size} viewBox="0 0 24 24" width={size}>
      {/* Central Longitudinal Fissure */}
      <Path
        d="M12 18V5"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.8"
      />
      {/* Medial Sulcus (Cerebral Cortex folds) */}
      <Path
        d="M15 13a4.17 4.17 0 0 1-3-4 4.17 4.17 0 0 1-3 4"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.8"
      />
      {/* Superior Sagittal Lobes */}
      <Path
        d="M17.598 6.5A3 3 0 1 0 12 5a3 3 0 1 0-5.598 1.5"
        fill={color}
        fillOpacity={0.18}
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.8"
      />
      {/* Right Parietal/Frontal Lobe */}
      <Path
        d="M17.997 5.125a4 4 0 0 1 2.526 5.77"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.8"
      />
      {/* Right Temporal/Occipital Lobe */}
      <Path
        d="M18 18a4 4 0 0 0 2-7.464"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.8"
      />
      {/* Cerebellar / Occipital Base Lobes */}
      <Path
        d="M19.967 17.483A4 4 0 1 1 12 18a4 4 0 1 1-7.967-.517"
        fill={color}
        fillOpacity={0.18}
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.8"
      />
      {/* Left Temporal/Occipital Lobe */}
      <Path
        d="M6 18a4 4 0 0 1-2-7.464"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.8"
      />
      {/* Left Parietal/Frontal Lobe */}
      <Path
        d="M6.003 5.125a4 4 0 0 0-2.526 5.77"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.8"
      />
    </Svg>
  );
}

export function MindfulnessIcon({
  color = '#EC4899',
  size = 26,
}: {
  color?: string;
  size?: number;
}) {
  return (
    <Svg fill="none" height={size} viewBox="0 0 24 24" width={size}>
      {/* Layer 1: Diffuse Neon Glow */}
      {/* Top 2 Dots */}
      <Circle cx="7.2" cy="4.2" fill={color} opacity={0.4} r="0.9" />
      <Circle cx="16.8" cy="4.2" fill={color} opacity={0.4} r="0.9" />
      {/* Underline Smile */}
      <Path
        d="M 6.5 19.4 C 9.5 20.8, 14.5 20.8, 17.5 19.4"
        stroke={color}
        strokeLinecap="round"
        strokeOpacity={0.35}
        strokeWidth={3.5}
      />
      {/* Outer Left Petal */}
      <Path
        d="M 12 17.0 C 9.0 16.5, 3.5 14.5, 2.5 11.2 C 3.5 10.0, 8.5 11.0, 12 17.0 Z"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeOpacity={0.35}
        strokeWidth={3.5}
      />
      {/* Outer Right Petal */}
      <Path
        d="M 12 17.0 C 15.0 16.5, 20.5 14.5, 21.5 11.2 C 20.5 10.0, 15.5 11.0, 12 17.0 Z"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeOpacity={0.35}
        strokeWidth={3.5}
      />
      {/* Inner Left Petal */}
      <Path
        d="M 12 17.0 C 9.5 15.5, 5.0 12.5, 5.8 8.0 C 7.2 8.5, 10.5 12.0, 12 17.0 Z"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeOpacity={0.35}
        strokeWidth={3.5}
      />
      {/* Inner Right Petal */}
      <Path
        d="M 12 17.0 C 14.5 15.5, 19.0 12.5, 18.2 8.0 C 16.8 8.5, 13.5 12.0, 12 17.0 Z"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeOpacity={0.35}
        strokeWidth={3.5}
      />
      {/* Center Petal */}
      <Path
        d="M 12 4.6 C 10.2 8.0, 9.8 13.0, 12 17.0 C 14.2 13.0, 13.8 8.0, 12 4.6 Z"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeOpacity={0.35}
        strokeWidth={3.5}
      />

      {/* Layer 2: Inner Neon Bloom */}
      <Circle cx="7.2" cy="4.2" fill="#F472B6" opacity={0.8} r="0.8" />
      <Circle cx="16.8" cy="4.2" fill="#F472B6" opacity={0.8} r="0.8" />
      <Path
        d="M 6.5 19.4 C 9.5 20.8, 14.5 20.8, 17.5 19.4"
        stroke="#F472B6"
        strokeLinecap="round"
        strokeOpacity={0.7}
        strokeWidth={2.2}
      />
      <Path
        d="M 12 17.0 C 9.0 16.5, 3.5 14.5, 2.5 11.2 C 3.5 10.0, 8.5 11.0, 12 17.0 Z"
        fill="none"
        stroke="#F472B6"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeOpacity={0.7}
        strokeWidth={2.2}
      />
      <Path
        d="M 12 17.0 C 15.0 16.5, 20.5 14.5, 21.5 11.2 C 20.5 10.0, 15.5 11.0, 12 17.0 Z"
        fill="none"
        stroke="#F472B6"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeOpacity={0.7}
        strokeWidth={2.2}
      />
      <Path
        d="M 12 17.0 C 9.5 15.5, 5.0 12.5, 5.8 8.0 C 7.2 8.5, 10.5 12.0, 12 17.0 Z"
        fill="none"
        stroke="#F472B6"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeOpacity={0.7}
        strokeWidth={2.2}
      />
      <Path
        d="M 12 17.0 C 14.5 15.5, 19.0 12.5, 18.2 8.0 C 16.8 8.5, 13.5 12.0, 12 17.0 Z"
        fill="none"
        stroke="#F472B6"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeOpacity={0.7}
        strokeWidth={2.2}
      />
      <Path
        d="M 12 4.6 C 10.2 8.0, 9.8 13.0, 12 17.0 C 14.2 13.0, 13.8 8.0, 12 4.6 Z"
        fill="none"
        stroke="#F472B6"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeOpacity={0.7}
        strokeWidth={2.2}
      />

      {/* Layer 3: Crisp Bright Core */}
      <Circle cx="7.2" cy="4.2" fill="#FCE7F3" r="0.6" />
      <Circle cx="16.8" cy="4.2" fill="#FCE7F3" r="0.6" />
      <Path
        d="M 6.5 19.4 C 9.5 20.8, 14.5 20.8, 17.5 19.4"
        stroke="#FCE7F3"
        strokeLinecap="round"
        strokeWidth={1.3}
      />
      <Path
        d="M 12 17.0 C 9.0 16.5, 3.5 14.5, 2.5 11.2 C 3.5 10.0, 8.5 11.0, 12 17.0 Z"
        fill="none"
        stroke="#FCE7F3"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.3}
      />
      <Path
        d="M 12 17.0 C 15.0 16.5, 20.5 14.5, 21.5 11.2 C 20.5 10.0, 15.5 11.0, 12 17.0 Z"
        fill="none"
        stroke="#FCE7F3"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.3}
      />
      <Path
        d="M 12 17.0 C 9.5 15.5, 5.0 12.5, 5.8 8.0 C 7.2 8.5, 10.5 12.0, 12 17.0 Z"
        fill="none"
        stroke="#FCE7F3"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.3}
      />
      <Path
        d="M 12 17.0 C 14.5 15.5, 19.0 12.5, 18.2 8.0 C 16.8 8.5, 13.5 12.0, 12 17.0 Z"
        fill="none"
        stroke="#FCE7F3"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.3}
      />
      <Path
        d="M 12 4.6 C 10.2 8.0, 9.8 13.0, 12 17.0 C 14.2 13.0, 13.8 8.0, 12 4.6 Z"
        fill="none"
        stroke="#FCE7F3"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.3}
      />
    </Svg>
  );
}

export function CategoryIcon({
  category,
  size = 26,
}: {
  category: CompulsoryCategoryType;
  size?: number;
}) {
  switch (category) {
    case 'FITNESS':
      return <FitnessIcon color={COMPULSORY_CONFIGS.FITNESS.accentColor} size={size} />;
    case 'HYDRATION':
      return <HydrationIcon color={COMPULSORY_CONFIGS.HYDRATION.accentColor} size={size} />;
    case 'DEEP_WORK':
      return <DeepWorkIcon color={COMPULSORY_CONFIGS.DEEP_WORK.accentColor} size={size} />;
    case 'MINDFULNESS':
      return <MindfulnessIcon color={COMPULSORY_CONFIGS.MINDFULNESS.accentColor} size={size} />;
    default:
      return <FitnessIcon color={COMPULSORY_CONFIGS.FITNESS.accentColor} size={size} />;
  }
}
