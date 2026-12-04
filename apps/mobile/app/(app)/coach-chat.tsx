import React, { useState, useRef, useEffect } from 'react';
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
  ActivityIndicator,
  Alert,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeIn } from 'react-native-reanimated';
import {
  ChevronLeft,
  MessageSquare,
  Trash2,
  ArrowUp,
  Square,
  AlertCircle,
  RotateCcw,
} from 'lucide-react-native';
import { fontFamily } from '@/theme';
import { CoachBannerAd } from '@/components/ads/CoachBannerAd';
import { useAICoachStore } from '@/store/aiCoach.store';

const FOLLOW_UP_CHIPS = ['Make it a step-by-step plan', 'Explain in simpler words'];

function renderInlineTokens(text: string): React.ReactNode {
  const tokens = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g);

  return tokens.map((token, idx) => {
    if (token.startsWith('**') && token.endsWith('**')) {
      return (
        <Text key={idx} style={styles.markdownBold}>
          {token.slice(2, -2)}
        </Text>
      );
    }
    if (token.startsWith('*') && token.endsWith('*')) {
      return (
        <Text key={idx} style={styles.markdownItalic}>
          {token.slice(1, -1)}
        </Text>
      );
    }
    if (token.startsWith('`') && token.endsWith('`')) {
      return (
        <Text key={idx} style={styles.markdownCode}>
          {token.slice(1, -1)}
        </Text>
      );
    }
    return (
      <Text key={idx} style={styles.tokenText}>
        {token}
      </Text>
    );
  });
}

const FormattedAssistantMessage = React.memo(function FormattedAssistantMessage({
  content,
}: {
  content: string;
}) {
  const lines = content.split('\n');

  return (
    <View style={styles.assistantMessageContainer}>
      {lines.map((line, lineIdx) => {
        const trimmed = line.trim();
        if (!trimmed) {
          return <View key={lineIdx} style={styles.emptyLineSpacer} />;
        }

        // Headings: ### or ## or #
        const headingMatch = trimmed.match(/^(#{1,3})\s+(.*)$/);
        if (headingMatch && headingMatch[2]) {
          return (
            <Text key={lineIdx} style={styles.markdownHeading}>
              {renderInlineTokens(headingMatch[2])}
            </Text>
          );
        }

        // Numbered list: e.g. 1. **Bold Title.** Rest of text
        const numberedMatch = trimmed.match(/^(\d+\.)\s+(.*)$/);
        if (numberedMatch && numberedMatch[1] && numberedMatch[2]) {
          return (
            <View key={lineIdx} style={styles.listRow}>
              <Text style={styles.listNumber}>{numberedMatch[1]}</Text>
              <Text style={styles.listContent}>{renderInlineTokens(numberedMatch[2])}</Text>
            </View>
          );
        }

        // Bullet point: - or * or •
        const bulletMatch = trimmed.match(/^[-*•]\s+(.*)$/);
        if (bulletMatch && bulletMatch[1]) {
          return (
            <View key={lineIdx} style={styles.listRow}>
              <Text style={styles.bulletDot}>•</Text>
              <Text style={styles.listContent}>{renderInlineTokens(bulletMatch[1])}</Text>
            </View>
          );
        }

        // Standard body paragraph
        return (
          <Text key={lineIdx} style={styles.assistantBodyText}>
            {renderInlineTokens(line)}
          </Text>
        );
      })}
    </View>
  );
});

export default function CoachChatScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const scrollViewRef = useRef<ScrollView>(null);
  const [inputText, setInputText] = useState('');
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, () => setIsKeyboardVisible(true));
    const hideSub = Keyboard.addListener(hideEvent, () => setIsKeyboardVisible(false));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const {
    messages,
    isTyping,
    isStreaming,
    error,
    sendMessage,
    stopGeneration,
    retryLastMessage,
    clearMessages,
  } = useAICoachStore();

  const isGenerating = isTyping || isStreaming;
  const isSendDisabled = !inputText.trim() || isGenerating;

  useEffect(() => {
    const timer = setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }, 120);
    return () => clearTimeout(timer);
  }, [messages.length, isTyping]);

  // Cleanly abort any in-flight response when navigating away from chat
  useEffect(() => {
    return () => {
      const state = useAICoachStore.getState();
      if (state.isTyping || state.isStreaming) {
        state.stopGeneration();
      }
    };
  }, []);

  const handleSend = async (textToSend?: string) => {
    const text = (textToSend ?? inputText).trim();
    if (!text || isGenerating) return;

    if (!textToSend) {
      setInputText('');
    }
    const ok = await sendMessage(text);
    if (!ok && !textToSend && !useAICoachStore.getState().error) {
      setInputText(text);
    }
  };

  const handleClear = () => {
    Alert.alert(
      'Clear Conversation',
      'Are you sure you want to clear this conversation? Your chat history will be deleted.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: () => {
            stopGeneration();
            clearMessages();
            router.back();
          },
        },
      ],
    );
  };

  return (
    <>
      <StatusBar style="light" />
      <View style={[styles.screen, { paddingTop: Math.max(insets.top, 24) }]}>
        {/* ── Header Matching Reference Screenshot 2 ── */}
        <View style={styles.header}>
          <Pressable
            accessibilityLabel="Go back to Coach Home"
            accessibilityRole="button"
            hitSlop={8}
            style={styles.backButton}
            onPress={() => router.back()}
          >
            <ChevronLeft color="#FFFFFF" size={20} />
          </Pressable>

          <View style={styles.coachAvatar}>
            <MessageSquare color="#A855F7" size={18} />
          </View>

          <Text style={styles.headerTitle}>Coach</Text>

          <View style={styles.headerSpacer} />

          <Pressable
            accessibilityLabel="Clear conversation"
            accessibilityRole="button"
            hitSlop={8}
            style={styles.trashButton}
            onPress={handleClear}
          >
            <Trash2 color="#94A3B8" size={20} />
          </Pressable>
        </View>

        {/* Thin divider line below header */}
        <View style={styles.headerDivider} />

        {/* ── Scrollable Message Stream ── */}
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
          style={styles.contentContainer}
        >
          <ScrollView
            ref={scrollViewRef}
            contentContainerStyle={[styles.scrollContent, { paddingBottom: 24 }]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            style={styles.scrollView}
            onContentSizeChange={() => {
              scrollViewRef.current?.scrollToEnd({ animated: true });
            }}
          >
            {messages.map((message) => {
              if (message.role === 'user') {
                return (
                  <View key={message.id} style={styles.userBubbleContainer}>
                    <View style={styles.userBubble}>
                      <Text style={styles.userBubbleText}>{message.content}</Text>
                    </View>
                  </View>
                );
              }

              // Assistant message: NO bubble, plain text on dark background
              return <FormattedAssistantMessage key={message.id} content={message.content} />;
            })}

            {/* Thinking state (shows until first token arrives) */}
            {isTyping && (
              <Animated.View entering={FadeIn.duration(200)} style={styles.thinkingContainer}>
                <ActivityIndicator color="#A855F7" size="small" />
                <Text style={styles.thinkingText}>Thinking...</Text>
              </Animated.View>
            )}

            {/* Error Banner with Retry */}
            {error && (
              <Animated.View entering={FadeIn.duration(250)} style={styles.errorContainer}>
                <AlertCircle color="#EF4444" size={18} />
                <View style={styles.errorContent}>
                  <Text style={styles.errorText}>{error}</Text>
                  <Pressable style={styles.retryButton} onPress={retryLastMessage}>
                    <RotateCcw color="#C084FC" size={14} />
                    <Text style={styles.retryButtonText}>Retry</Text>
                  </Pressable>
                </View>
              </Animated.View>
            )}
          </ScrollView>

          {/* ── Bottom Input Section + Follow-up Chips ── */}
          <View
            style={[
              styles.bottomSection,
              { paddingBottom: isKeyboardVisible ? Math.max(insets.bottom, 12) : 10 },
            ]}
          >
            {/* Follow-up chips row (visible when NOT generating and messages exist) */}
            {!isGenerating && messages.length > 0 && (
              <View style={styles.followUpRow}>
                {FOLLOW_UP_CHIPS.map((chip) => (
                  <Pressable
                    key={chip}
                    accessibilityLabel={chip}
                    accessibilityRole="button"
                    onPress={() => handleSend(chip)}
                  >
                    {({ pressed }) => (
                      <View style={[styles.followUpChip, pressed && styles.followUpChipPressed]}>
                        <Text style={styles.followUpChipText}>{chip}</Text>
                      </View>
                    )}
                  </Pressable>
                ))}
              </View>
            )}

            {/* Input Capsule with centered up-arrow send button or stop generation button */}
            <View style={styles.inputCapsule}>
              <TextInput
                accessibilityLabel="Ask the AI Coach a question"
                editable={!isGenerating}
                multiline={true}
                placeholder={isGenerating ? 'Thinking...' : 'Ask anything...'}
                placeholderTextColor="rgba(255, 255, 255, 0.45)"
                returnKeyType="send"
                scrollEnabled={true}
                selectionColor="#A855F7"
                style={styles.textInput}
                submitBehavior="submit"
                textAlignVertical="center"
                value={inputText}
                onChangeText={setInputText}
                onSubmitEditing={() => {
                  if (!isSendDisabled) {
                    handleSend();
                  }
                }}
              />
              <Pressable
                accessibilityHint={
                  isGenerating
                    ? 'Stops response generation'
                    : 'Submits your message to the AI Coach'
                }
                accessibilityLabel={isGenerating ? 'Stop generating response' : 'Send message'}
                accessibilityRole="button"
                accessibilityState={{
                  disabled: !isGenerating && isSendDisabled,
                  busy: isGenerating,
                }}
                disabled={!isGenerating && isSendDisabled}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                style={styles.sendButtonHitTarget}
                onPress={() => {
                  if (isGenerating) {
                    stopGeneration();
                  } else {
                    void handleSend();
                  }
                }}
              >
                {({ pressed }) => (
                  <View
                    style={[
                      styles.sendButton,
                      !isGenerating && isSendDisabled && styles.sendButtonDisabled,
                      isGenerating && styles.stopButton,
                      pressed && (!isSendDisabled || isGenerating) && styles.sendButtonPressed,
                    ]}
                  >
                    {isGenerating ? (
                      <Square color="#FFFFFF" fill="#FFFFFF" size={14} />
                    ) : (
                      <ArrowUp color={isSendDisabled ? '#8E8EA8' : '#FFFFFF'} size={20} />
                    )}
                  </View>
                )}
              </Pressable>
            </View>
          </View>

          {/* ── Coach Adaptive Banner Slot (Below input, within safe area, hidden on keyboard) ── */}
          {!isKeyboardVisible && (
            <View style={[styles.bannerSlot, { paddingBottom: Math.max(insets.bottom, 8) }]}>
              <CoachBannerAd isKeyboardVisible={isKeyboardVisible} />
            </View>
          )}
        </KeyboardAvoidingView>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#07070D',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#181427',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  coachAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#22143E',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 12,
  },
  headerTitle: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 18,
    color: '#FFFFFF',
    marginLeft: 10,
  },
  headerSpacer: {
    flex: 1,
  },
  trashButton: {
    padding: 8,
  },
  headerDivider: {
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
    width: '100%',
  },
  contentContainer: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    gap: 16,
  },

  /* ── User Bubble (Purple, right-aligned) ── */
  userBubbleContainer: {
    alignSelf: 'flex-end',
    maxWidth: '86%',
  },
  userBubble: {
    backgroundColor: '#7749DE',
    borderRadius: 20,
    borderBottomRightRadius: 4,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  userBubbleText: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 15,
    color: '#FFFFFF',
    lineHeight: 22,
  },

  /* ── Assistant Message (Plain text on dark background, NO bubble) ── */
  assistantMessageContainer: {
    width: '100%',
    marginVertical: 4,
  },
  emptyLineSpacer: {
    height: 12,
  },
  assistantBodyText: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 15.5,
    lineHeight: 24,
    color: '#F1F5F9',
    marginBottom: 6,
  },
  tokenText: {
    color: '#F1F5F9',
  },
  markdownHeading: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 17,
    color: '#FFFFFF',
    marginTop: 8,
    marginBottom: 6,
  },
  markdownBold: {
    fontFamily: fontFamily.inter.bold,
    color: '#FFFFFF',
  },
  markdownItalic: {
    fontStyle: 'italic',
    color: '#E2E8F0',
  },
  markdownCode: {
    fontFamily: fontFamily.mono.regular,
    fontSize: 13.5,
    color: '#E879F9',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginVertical: 4,
  },
  listNumber: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 15.5,
    lineHeight: 24,
    color: '#FFFFFF',
    marginRight: 6,
  },
  bulletDot: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 18,
    lineHeight: 24,
    color: '#A855F7',
    marginRight: 8,
    marginLeft: 2,
  },
  listContent: {
    flex: 1,
    fontFamily: fontFamily.inter.regular,
    fontSize: 15.5,
    lineHeight: 24,
    color: '#F1F5F9',
  },

  /* ── Thinking & Error States ── */
  thinkingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  thinkingText: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 14.5,
    color: '#A855F7',
  },
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.35)',
    borderRadius: 14,
    padding: 12,
    gap: 10,
    marginTop: 6,
  },
  errorContent: {
    flex: 1,
  },
  errorText: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 13.5,
    color: '#FCA5A5',
    lineHeight: 18,
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(192, 132, 252, 0.18)',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  retryButtonText: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 12.5,
    color: '#C084FC',
  },

  /* ── Bottom Section (Follow-up chips + Input capsule) ── */
  bottomSection: {
    paddingHorizontal: 16,
    paddingTop: 8,
    backgroundColor: '#07070D',
  },
  bannerSlot: {
    width: '100%',
    backgroundColor: '#07070D',
  },
  followUpRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
    flexWrap: 'wrap',
  },
  followUpChip: {
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    backgroundColor: '#141026',
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  followUpChipPressed: {
    opacity: 0.8,
    backgroundColor: '#221845',
  },
  followUpChipText: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 13.5,
    color: '#E2E8F0',
  },
  inputCapsule: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    maxHeight: 120,
    borderRadius: 26,
    backgroundColor: '#130F24',
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.28)',
    paddingLeft: 16,
    paddingRight: 8,
    paddingVertical: 5,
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
    backgroundColor: '#A855F7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stopButton: {
    backgroundColor: '#A855F7',
  },
  sendButtonDisabled: {
    backgroundColor: '#261C3D',
    borderWidth: 1,
    borderColor: '#3B2C5E',
  },
  sendButtonPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.94 }],
  },
});
