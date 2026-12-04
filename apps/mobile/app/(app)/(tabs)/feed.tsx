import React, { useState, useEffect, useRef, useCallback, memo } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Keyboard,
  LayoutAnimation,
  UIManager,
  ActivityIndicator,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, {
  Defs,
  LinearGradient as SvgLinearGradient,
  Stop,
  Text as SvgText,
  Rect,
} from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import {
  Bell,
  Lightbulb,
  ChevronRight,
  Briefcase,
  GraduationCap,
  Leaf,
  Target,
  Zap,
  ArrowUp,
  Brain,
} from 'lucide-react-native';
import { fontFamily, useTheme } from '@/theme';
import { useBottomTabBarPadding } from '@/components/navigation/FloatingTabBar';
import { CoachBannerAd } from '@/components/ads/CoachBannerAd';
import { useAICoachStore } from '@/store/aiCoach.store';

/**
 * Custom Crisp Dumbbell SVG matching the Health category icon in reference
 */
function HealthDumbbellIcon({ size = 18, color = '#2DD4BF' }: { size?: number; color?: string }) {
  return (
    <Svg height={size} viewBox="0 0 24 24" width={size}>
      <Rect fill={color} height={12} rx={2} width={4} x={3} y={6} />
      <Rect fill={color} height={12} rx={2} width={4} x={17} y={6} />
      <Rect fill={color} height={4} rx={1} width={10} x={7} y={10} />
    </Svg>
  );
}

interface CategoryCardItem {
  id: string;
  title: string;
  description: string;
  prompt: string;
  icon: React.ComponentType<{ color: string; size: number }>;
  iconColor: string;
  chipBg: string;
  borderColor: string;
  gradientColors: [string, string];
  chevronCircleBg: string;
  chevronColor: string;
}

const CATEGORY_CARDS: {
  row1: [CategoryCardItem, CategoryCardItem];
  row2: [CategoryCardItem, CategoryCardItem];
} = {
  row1: [
    {
      id: 'career',
      title: 'Career',
      description: 'Grow and find opportunities.',
      prompt: 'How can I accelerate my career growth and build better opportunities?',
      icon: Briefcase,
      iconColor: '#FFFFFF',
      chipBg: '#7C3AED',
      borderColor: 'rgba(168, 85, 247, 0.45)',
      gradientColors: ['rgba(35, 16, 75, 0.85)', 'rgba(18, 9, 40, 0.95)'],
      chevronCircleBg: '#2D1452',
      chevronColor: '#C084FC',
    },
    {
      id: 'health',
      title: 'Health',
      description: 'Fitness, energy and habits.',
      prompt: 'How can I improve my fitness, energy and daily habits?',
      icon: HealthDumbbellIcon,
      iconColor: '#2DD4BF',
      chipBg: '#0D9488',
      borderColor: 'rgba(20, 184, 166, 0.45)',
      gradientColors: ['rgba(5, 42, 45, 0.85)', 'rgba(3, 24, 26, 0.95)'],
      chevronCircleBg: '#0A3833',
      chevronColor: '#2DD4BF',
    },
  ],
  row2: [
    {
      id: 'skills',
      title: 'Skills',
      description: 'Learn and master new skills.',
      prompt: 'How can I learn and master new skills faster?',
      icon: GraduationCap,
      iconColor: '#FFFFFF',
      chipBg: '#2563EB',
      borderColor: 'rgba(59, 130, 246, 0.45)',
      gradientColors: ['rgba(8, 30, 72, 0.85)', 'rgba(4, 16, 42, 0.95)'],
      chevronCircleBg: '#0C2A58',
      chevronColor: '#38BDF8',
    },
    {
      id: 'life',
      title: 'Life',
      description: 'Discipline and a better routine.',
      prompt: 'How can I build more discipline and a better daily routine?',
      icon: Leaf,
      iconColor: '#FFFFFF',
      chipBg: '#D97706',
      borderColor: 'rgba(217, 119, 6, 0.45)',
      gradientColors: ['rgba(48, 28, 8, 0.85)', 'rgba(25, 14, 4, 0.95)'],
      chevronCircleBg: '#442608',
      chevronColor: '#FBBF24',
    },
  ],
};

const TRY_ASKING_ITEMS = [
  {
    id: 'plan-week',
    prompt: 'Plan my week around my goals',
    icon: Target,
    iconColor: '#C084FC',
  },
  {
    id: 'workout',
    prompt: 'Give me a quick 15-minute workout',
    icon: Zap,
    iconColor: '#C084FC',
  },
];

// Memoized Category Card Component
const CategoryCardComponent = memo(function CategoryCardComponent({
  item,
  onPress,
}: {
  item: CategoryCardItem;
  onPress: (prompt: string) => void;
}) {
  const { isLight } = useTheme();
  const IconComponent = item.icon;
  const gradientColors = isLight
    ? (['#FFFFFF', '#FFFFFF'] as [string, string])
    : item.gradientColors;
  const borderColor = isLight ? '#E2E6EF' : item.borderColor;
  const chevronBg = isLight
    ? item.id === 'career'
      ? '#EDE9FE'
      : item.id === 'health'
        ? '#CCFBF1'
        : item.id === 'skills'
          ? '#DBEAFE'
          : '#FEF3C7'
    : item.chevronCircleBg;
  const chevronColor = isLight
    ? item.id === 'career'
      ? '#7138D4'
      : item.id === 'health'
        ? '#0D9488'
        : item.id === 'skills'
          ? '#2563EB'
          : '#D97706'
    : item.chevronColor;

  return (
    <Pressable
      accessibilityHint={`Sends question: "${item.prompt}"`}
      accessibilityLabel={`${item.title} category. ${item.description}`}
      accessibilityRole="button"
      style={styles.cardPressable}
      onPress={() => onPress(item.prompt)}
    >
      {({ pressed }) => (
        <LinearGradient
          colors={gradientColors}
          end={{ x: 1, y: 1 }}
          start={{ x: 0, y: 0 }}
          style={[styles.cardGradient, { borderColor }, pressed && styles.cardPressed]}
        >
          <View style={styles.cardContentRow}>
            {/* Left Icon Chip */}
            <View style={[styles.cardIconChip, { backgroundColor: item.chipBg }]}>
              <IconComponent color={item.iconColor} size={16} />
            </View>

            {/* Middle Text Column */}
            <View style={styles.cardTextCol}>
              <Text
                adjustsFontSizeToFit
                maxFontSizeMultiplier={1.1}
                minimumFontScale={0.85}
                numberOfLines={1}
                style={[styles.cardTitle, isLight && { color: '#172033' }]}
              >
                {item.title}
              </Text>
              <Text
                adjustsFontSizeToFit
                maxFontSizeMultiplier={1.1}
                minimumFontScale={0.82}
                numberOfLines={2}
                style={[styles.cardDescription, isLight && { color: '#536174' }]}
              >
                {item.description}
              </Text>
            </View>

            {/* Right Circular Chevron */}
            <View style={[styles.cardChevronCircle, { backgroundColor: chevronBg }]}>
              <ChevronRight color={chevronColor} size={12} />
            </View>
          </View>
        </LinearGradient>
      )}
    </Pressable>
  );
});

// Memoized Suggestion Row Component
const SuggestionRowComponent = memo(function SuggestionRowComponent({
  item,
  onPress,
}: {
  item: (typeof TRY_ASKING_ITEMS)[0];
  onPress: (prompt: string) => void;
}) {
  const { isLight } = useTheme();
  const Icon = item.icon;

  return (
    <Pressable
      accessibilityHint="Sends this suggested question to the coach"
      accessibilityLabel={item.prompt}
      accessibilityRole="button"
      style={styles.suggestionPressable}
      onPress={() => onPress(item.prompt)}
    >
      {({ pressed }) => (
        <View
          style={[
            styles.suggestionRow,
            isLight && {
              backgroundColor: '#FFFFFF',
              borderColor: '#E2E6EF',
              shadowColor: 'rgba(0,0,0,0.04)',
            },
            pressed && styles.cardPressed,
          ]}
        >
          <View style={[styles.suggestionIconCircle, isLight && { backgroundColor: '#EDE9FE' }]}>
            <Icon color={isLight ? '#7138D4' : item.iconColor} size={16} />
          </View>

          <Text
            maxFontSizeMultiplier={1.1}
            numberOfLines={1}
            style={[styles.suggestionText, isLight && { color: '#172033' }]}
          >
            {item.prompt}
          </Text>

          <ChevronRight color={isLight ? '#7138D4' : '#C084FC'} size={18} />
        </View>
      )}
    </Pressable>
  );
});

const DEFAULT_ANDROID_KEYBOARD_OFFSET = 300;

export default function AICoachHomeScreen() {
  const router = useRouter();
  const { isLight } = useTheme();
  const insets = useSafeAreaInsets();
  const bottomTabBarPadding = useBottomTabBarPadding();
  const [inputText, setInputText] = useState('');
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const isNavigatingRef = useRef(false);
  const isSendingRef = useRef(false);
  const navResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { sendMessage, isTyping, isStreaming } = useAICoachStore();
  const isSending = isTyping || isStreaming || isSubmitting;

  useEffect(() => {
    isSendingRef.current = isSending;
  }, [isSending]);

  useEffect(() => {
    return () => {
      if (navResetTimerRef.current) {
        clearTimeout(navResetTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
      UIManager.setLayoutAnimationEnabledExperimental(true);
    }

    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, (e) => {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setIsKeyboardVisible(true);
      if (e?.endCoordinates?.height && e.endCoordinates.height > 0) {
        setKeyboardHeight(e.endCoordinates.height);
      }
    });

    const hideSub = Keyboard.addListener(hideEvent, () => {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setIsKeyboardVisible(false);
      setKeyboardHeight(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const handleSelectPrompt = useCallback(
    async (promptText: string) => {
      if (typeof promptText !== 'string') return;
      const text = promptText.trim();
      if (
        !text ||
        isNavigatingRef.current ||
        isSendingRef.current ||
        useAICoachStore.getState().isTyping ||
        useAICoachStore.getState().isStreaming
      ) {
        return;
      }

      isNavigatingRef.current = true;
      setIsSubmitting(true);
      setSendError(null);
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      Keyboard.dismiss();

      try {
        router.push('/(app)/coach-chat');
        setInputText('');
        const ok = await sendMessage(text);
        if (!ok && !useAICoachStore.getState().error) {
          setInputText(text);
        }
      } catch (err) {
        setInputText(text);
        setSendError(err instanceof Error ? err.message : 'Failed to send message. Try again.');
      } finally {
        setIsSubmitting(false);
        if (navResetTimerRef.current) {
          clearTimeout(navResetTimerRef.current);
        }
        navResetTimerRef.current = setTimeout(() => {
          isNavigatingRef.current = false;
        }, 600);
      }
    },
    [router, sendMessage],
  );

  const hasInputText = inputText.trim().length > 0;
  const isSendDisabled = !hasInputText || isSending;

  const effectiveKeyboardHeight =
    keyboardHeight > 0 ? keyboardHeight : DEFAULT_ANDROID_KEYBOARD_OFFSET;

  const inputBottomPadding = isKeyboardVisible
    ? Platform.OS === 'android'
      ? effectiveKeyboardHeight + 12
      : 12
    : 10;

  return (
    <View
      style={[
        styles.screen,
        isLight && { backgroundColor: '#F6F7FB' },
        {
          paddingTop: Math.max(insets.top, 16),
          paddingLeft: insets.left,
          paddingRight: insets.right,
        },
      ]}
    >
      <StatusBar style={isLight ? 'dark' : 'light'} />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
        style={styles.keyboardContainer}
      >
        <ScrollView
          bounces={false}
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingBottom: isKeyboardVisible ? 24 : 160,
            },
          ]}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          overScrollMode="never"
          showsVerticalScrollIndicator={false}
          style={styles.scrollView}
        >
          {/* ── 1. Header ── */}
          <View style={styles.header}>
            <View
              accessibilityLabel="Real Leveling Coach. Your personal guide to a stronger, better you."
              accessibilityRole="header"
              accessible={true}
              style={styles.headerTextCol}
            >
              <Text
                maxFontSizeMultiplier={1.1}
                style={[styles.headerLabel, isLight && { color: '#7138D4' }]}
              >
                REAL LEVELING •
              </Text>
              <View style={styles.svgTitleContainer}>
                <Svg height={52} width={180}>
                  <Defs>
                    <SvgLinearGradient id="coachGrad" x1="0%" x2="100%" y1="0%" y2="0%">
                      <Stop offset="0%" stopColor={isLight ? '#7138D4' : '#E879F9'} />
                      <Stop offset="45%" stopColor={isLight ? '#9333EA' : '#C084FC'} />
                      <Stop offset="100%" stopColor={isLight ? '#2563EB' : '#93C5FD'} />
                    </SvgLinearGradient>
                  </Defs>
                  <SvgText
                    fill="url(#coachGrad)"
                    fontFamily={fontFamily.inter.bold}
                    fontSize="46"
                    fontWeight="700"
                    x="0"
                    y="39"
                  >
                    Coach
                  </SvgText>
                </Svg>
              </View>
              <Text
                maxFontSizeMultiplier={1.1}
                numberOfLines={2}
                style={[styles.headerSubtitle, isLight && { color: '#536174' }]}
              >
                Your personal guide to a stronger, better you.
              </Text>
            </View>

            {/* Notification Bell: 44x44 circle, #12121E, 1px #222236 */}
            <Pressable
              accessibilityHint="Opens notification screen"
              accessibilityLabel="Notifications"
              accessibilityRole="button"
              hitSlop={8}
              style={[
                styles.bellButton,
                isLight && { backgroundColor: '#FFFFFF', borderColor: '#E2E6EF' },
              ]}
              onPress={() => router.push('/(app)/notifications')}
            >
              <Bell color={isLight ? '#536174' : '#FFFFFF'} size={20} />
            </Pressable>
          </View>

          {/* ── 2. Main Personalized Plan Card ── */}
          <Pressable
            accessibilityHint="Asks AI Coach to generate a personalized daily plan"
            accessibilityLabel="What should I do today?"
            accessibilityRole="button"
            style={styles.heroWrapper}
            onPress={() => handleSelectPrompt('What should I do today?')}
          >
            {({ pressed }) => (
              <LinearGradient
                colors={isLight ? ['#FFFFFF', '#FAF5FF'] : ['#27144D', '#140A29']}
                end={{ x: 1, y: 1 }}
                start={{ x: 0, y: 0 }}
                style={[
                  styles.heroCard,
                  isLight && { borderColor: '#E2E6EF', shadowColor: 'rgba(0,0,0,0.06)' },
                  pressed && styles.cardPressed,
                ]}
              >
                {/* Lightbulb outline icon 30, color #C084FC */}
                <Lightbulb color={isLight ? '#7138D4' : '#C084FC'} size={30} />

                {/* Middle Text Column */}
                <View style={styles.heroMiddle}>
                  <Text
                    adjustsFontSizeToFit
                    maxFontSizeMultiplier={1.1}
                    minimumFontScale={0.85}
                    numberOfLines={1}
                    style={[styles.heroTitle, isLight && { color: '#172033' }]}
                  >
                    What should I do{' '}
                    <Text style={[styles.heroTitlePurple, isLight && { color: '#7138D4' }]}>
                      today?
                    </Text>
                  </Text>
                  <Text
                    adjustsFontSizeToFit
                    maxFontSizeMultiplier={1.1}
                    minimumFontScale={0.85}
                    numberOfLines={1}
                    style={[styles.heroSubtitle, isLight && { color: '#536174' }]}
                  >
                    Get a personalized plan based on your goals.
                  </Text>
                </View>

                {/* Right: 38x38 circle, #2B1655, chevron #C084FC */}
                <View style={[styles.heroChevronBtn, isLight && { backgroundColor: '#EDE9FE' }]}>
                  <ChevronRight color={isLight ? '#7138D4' : '#C084FC'} size={19} />
                </View>
              </LinearGradient>
            )}
          </Pressable>

          {/* ── 3. 2x2 Category Grid (Pure 2-Column Responsive Row Grid) ── */}
          <View style={styles.categoryGrid}>
            <View style={styles.categoryRow}>
              <CategoryCardComponent item={CATEGORY_CARDS.row1[0]} onPress={handleSelectPrompt} />
              <CategoryCardComponent item={CATEGORY_CARDS.row1[1]} onPress={handleSelectPrompt} />
            </View>
            <View style={styles.categoryRow}>
              <CategoryCardComponent item={CATEGORY_CARDS.row2[0]} onPress={handleSelectPrompt} />
              <CategoryCardComponent item={CATEGORY_CARDS.row2[1]} onPress={handleSelectPrompt} />
            </View>
          </View>

          {/* ── 4. TRY ASKING ── */}
          <Text
            maxFontSizeMultiplier={1.1}
            style={[styles.tryAskingLabel, isLight && { color: '#78869A' }]}
          >
            TRY ASKING
          </Text>
          <View style={styles.tryAskingContainer}>
            {TRY_ASKING_ITEMS.map((item) => (
              <SuggestionRowComponent key={item.id} item={item} onPress={handleSelectPrompt} />
            ))}
          </View>
        </ScrollView>

        {/* ── 5. InputBar (OUTSIDE ScrollView, pinned above tab bar) ── */}
        <View
          style={[
            styles.inputBarOuter,
            isLight && { backgroundColor: '#F6F7FB' },
            {
              paddingBottom: inputBottomPadding,
            },
          ]}
        >
          {sendError ? (
            <View style={[styles.sendErrorBanner, isLight && styles.sendErrorBannerLight]}>
              <Text
                numberOfLines={2}
                style={[styles.sendErrorText, isLight && styles.sendErrorTextLight]}
              >
                {sendError}
              </Text>
              <Pressable
                accessibilityLabel="Retry sending message"
                accessibilityRole="button"
                hitSlop={6}
                style={styles.sendErrorRetryBtn}
                onPress={() => {
                  if (!isSendDisabled) {
                    void handleSelectPrompt(inputText);
                  }
                }}
              >
                <Text style={styles.sendErrorRetryText}>Retry</Text>
              </Pressable>
            </View>
          ) : null}
          <View
            style={[
              styles.inputCapsule,
              isLight && {
                backgroundColor: '#FFFFFF',
                borderColor: '#E2E6EF',
                shadowColor: 'rgba(0,0,0,0.06)',
              },
            ]}
          >
            <View
              accessible={false}
              importantForAccessibility="no-hide-descendants"
              style={styles.inputBrainIcon}
            >
              <Brain color={isLight ? '#7138D4' : '#C084FC'} size={20} />
            </View>
            <TextInput
              accessibilityLabel="Ask the AI Coach a question"
              editable={!isSending}
              maxFontSizeMultiplier={1.1}
              multiline={true}
              placeholder={isSending ? 'Sending...' : 'What should I do next...'}
              placeholderTextColor={isLight ? '#78869A' : '#666687'}
              returnKeyType="send"
              scrollEnabled={true}
              selectionColor={isLight ? '#7138D4' : '#8B5CF6'}
              style={[styles.textInput, isLight && { color: '#172033' }]}
              submitBehavior="submit"
              textAlignVertical="center"
              value={inputText}
              onChangeText={(next) => {
                if (sendError) setSendError(null);
                setInputText(next);
              }}
              onSubmitEditing={() => {
                if (!isSendDisabled) {
                  void handleSelectPrompt(inputText);
                }
              }}
            />
            <Pressable
              accessibilityHint="Submits your prompt to the AI Coach"
              accessibilityLabel={isSending ? 'Sending message' : 'Send message'}
              accessibilityRole="button"
              accessibilityState={{ disabled: isSendDisabled, busy: isSending }}
              disabled={isSendDisabled}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={styles.sendButtonHitTarget}
              onPress={() => {
                void handleSelectPrompt(inputText);
              }}
            >
              {({ pressed }) => (
                <View
                  style={[
                    styles.sendButton,
                    isSending
                      ? isLight
                        ? styles.sendButtonSendingLight
                        : styles.sendButtonSendingDark
                      : !hasInputText
                        ? isLight
                          ? styles.sendButtonDisabledLight
                          : styles.sendButtonDisabled
                        : isLight
                          ? styles.sendButtonActiveLight
                          : styles.sendButtonActiveDark,
                    pressed && !isSendDisabled && styles.sendButtonPressed,
                  ]}
                >
                  {isSending ? (
                    <ActivityIndicator color="#FFFFFF" size="small" />
                  ) : (
                    <ArrowUp
                      color={!hasInputText ? (isLight ? '#64748B' : '#8E8EA8') : '#FFFFFF'}
                      size={20}
                    />
                  )}
                </View>
              )}
            </Pressable>
          </View>
        </View>

        {/* ── 6. Coach Adaptive Banner Slot (Above FloatingTabBar, hidden when keyboard opens) ── */}
        {!isKeyboardVisible && (
          <View
            style={[
              styles.bannerSlot,
              isLight && { backgroundColor: '#F6F7FB' },
              { paddingBottom: bottomTabBarPadding },
            ]}
          >
            <CoachBannerAd isKeyboardVisible={isKeyboardVisible} />
          </View>
        )}
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#060B17',
  },
  keyboardContainer: {
    flex: 1,
    width: '100%',
  },
  scrollView: {
    flex: 1,
    width: '100%',
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
    width: '100%',
  },

  /* ── 1. Header ── */
  header: {
    position: 'relative',
    marginBottom: 0,
    width: '100%',
  },
  headerTextCol: {
    maxWidth: '78%',
  },
  headerLabel: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 12,
    letterSpacing: 2.5,
    color: '#9894BF',
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  svgTitleContainer: {
    height: 52,
    justifyContent: 'center',
  },
  headerSubtitle: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 15,
    lineHeight: 21,
    color: '#8E8EA8',
    marginTop: 4,
  },
  bellButton: {
    position: 'absolute',
    top: 2,
    right: 0,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#12121E',
    borderWidth: 1,
    borderColor: '#222236',
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* ── 2. Hero Card ── */
  heroWrapper: {
    marginTop: 18,
    borderRadius: 20,
    width: '100%',
  },
  heroCard: {
    height: 80,
    borderRadius: 20,
    borderWidth: 1.2,
    borderColor: 'rgba(168, 85, 247, 0.45)',
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    width: '100%',
    shadowColor: '#A855F7',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 4,
  },
  heroMiddle: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
  },
  heroTitle: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 18,
    color: '#FFFFFF',
    marginBottom: 2,
  },
  heroTitlePurple: {
    color: '#C084FC',
  },
  heroSubtitle: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 12,
    color: '#9898B3',
  },
  heroChevronBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#2B1655',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },

  /* ── 3. 2x2 Category Grid (Pure 2-Column Responsive Row Grid) ── */
  categoryGrid: {
    marginTop: 12,
    width: '100%',
    gap: 10,
  },
  categoryRow: {
    flexDirection: 'row',
    width: '100%',
    gap: 10,
  },
  cardPressable: {
    flex: 1,
    minWidth: 0,
  },
  cardGradient: {
    width: '100%',
    height: 84,
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 8,
    justifyContent: 'center',
  },
  cardContentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
  },
  cardIconChip: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  cardTextCol: {
    flex: 1,
    minWidth: 0,
    marginLeft: 8,
    marginRight: 4,
    justifyContent: 'center',
  },
  cardTitle: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 15,
    lineHeight: 18,
    color: '#FFFFFF',
    marginBottom: 2,
  },
  cardDescription: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 11,
    lineHeight: 14,
    color: '#8E8EA8',
  },
  cardChevronCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },

  /* ── 4. TRY ASKING ── */
  tryAskingLabel: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 11.5,
    letterSpacing: 2.5,
    color: '#70708C',
    textTransform: 'uppercase',
    marginTop: 14,
    marginBottom: 8,
  },
  tryAskingContainer: {
    gap: 8,
    width: '100%',
  },
  suggestionPressable: {
    width: '100%',
  },
  suggestionRow: {
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#1E2538',
    backgroundColor: '#090F1F',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    width: '100%',
  },
  suggestionIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#2F0E51',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    flexShrink: 0,
  },
  suggestionText: {
    flex: 1,
    minWidth: 0,
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 14,
    color: '#FFFFFF',
    marginRight: 8,
  },

  /* ── 5. InputBar & Banner Slot ── */
  inputBarOuter: {
    paddingHorizontal: 20,
    paddingTop: 8,
    backgroundColor: '#060B17',
  },
  bannerSlot: {
    width: '100%',
    backgroundColor: '#060B17',
  },
  inputCapsule: {
    minHeight: 52,
    maxHeight: 120,
    borderRadius: 26,
    backgroundColor: '#0B1121',
    borderWidth: 1,
    borderColor: '#20293D',
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 14,
    paddingRight: 8,
    paddingVertical: 5,
    shadowColor: '#8B5CF6',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  inputBrainIcon: {
    marginRight: 8,
    alignSelf: 'center',
    justifyContent: 'center',
    alignItems: 'center',
  },
  textInput: {
    flex: 1,
    fontFamily: fontFamily.inter.regular,
    fontSize: 15,
    lineHeight: 20,
    minHeight: 38,
    maxHeight: 108,
    color: '#FFFFFF',
    paddingVertical: Platform.OS === 'android' ? 4 : 6,
    marginRight: 10,
    includeFontPadding: false,
    textAlignVertical: 'center',
    minWidth: 0,
  },
  sendButtonHitTarget: {
    alignSelf: 'center',
    flexShrink: 0,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#8B3CF7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButtonActiveLight: {
    backgroundColor: '#7138D4',
  },
  sendButtonActiveDark: {
    backgroundColor: '#8B3CF7',
  },
  sendButtonSendingLight: {
    backgroundColor: '#7138D4',
    opacity: 0.85,
  },
  sendButtonSendingDark: {
    backgroundColor: '#8B3CF7',
    opacity: 0.85,
  },
  sendButtonDisabledLight: {
    backgroundColor: '#E8ECF4',
    borderWidth: 1,
    borderColor: '#D5DCE8',
  },
  sendButtonDisabled: {
    backgroundColor: '#1D1836',
    borderWidth: 1,
    borderColor: '#2E2652',
  },
  sendErrorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 14,
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.35)',
  },
  sendErrorBannerLight: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  sendErrorText: {
    flex: 1,
    fontFamily: fontFamily.inter.regular,
    fontSize: 12.5,
    color: '#FCA5A5',
  },
  sendErrorTextLight: {
    color: '#B91C1C',
  },
  sendErrorRetryBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: '#7138D4',
  },
  sendErrorRetryText: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 12,
    color: '#FFFFFF',
  },
  sendButtonPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.96 }],
  },
  cardPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
});
