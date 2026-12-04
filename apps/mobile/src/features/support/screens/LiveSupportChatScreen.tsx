/**
 * src/features/support/screens/LiveSupportChatScreen.tsx
 *
 * Pixel-accurate Live Support Chat Screen matching official product design reference.
 * Features:
 * - Fullscreen experience with hidden system status bar
 * - Custom top header with back button, centered title, online status, and 3-dot menu
 * - Top Support card with custom 3D Support Robot Avatar, online indicator, and "Live Support" badge
 * - Realtime Supabase message sync & persistence
 * - User bubbles with purple gradient and delivery checkmarks
 * - Support agent bubbles with dark slate card and robot avatar
 * - Professional empty state with quick starter prompts
 * - Quick action chips: "Send Screenshot", "Common Issues", "Talk to a Human", "Payment Help"
 * - Image attachment picker integration via expo-image-picker
 * - Keyboard-safe composer with animated send button
 * - Security & privacy bottom notice
 */
import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  FlatList,
  Keyboard,
  Modal,
  StatusBar as RNStatusBar,
  ScrollView,
  Alert,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import {
  ArrowLeft,
  MoreVertical,
  Send,
  Paperclip,
  Smile,
  ShieldCheck,
  Zap,
  FileText,
  HelpCircle,
  UserCheck,
  CreditCard,
  CheckCheck,
  RefreshCw,
  XCircle,
  X,
} from 'lucide-react-native';
import { SupportRobotAvatar } from '../components/SupportRobotAvatar';
import {
  useTicketDetails,
  useTicketMessages,
  useSendSupportMessage,
  useCloseTicket,
  useMyTickets,
  useCreateTicket,
} from '../hooks/useSupport';
import { useAuthStore } from '@/store/auth.store';
import { fontFamily, useAppTheme } from '@/theme';

interface LiveSupportChatScreenProps {
  ticketId?: string;
}

const QUICK_ACTIONS = [
  {
    id: 'screenshot',
    label: 'Send Screenshot',
    icon: FileText,
    type: 'action',
  },
  {
    id: 'common_issues',
    label: 'Common Issues',
    icon: HelpCircle,
    type: 'template',
    text: "I'm having an issue with my daily quests and workout tracking.",
  },
  {
    id: 'human',
    label: 'Talk to a Human',
    icon: UserCheck,
    type: 'template',
    text: 'I would like to speak directly with a support specialist.',
  },
  {
    id: 'payment',
    label: 'Payment Help',
    icon: CreditCard,
    type: 'template',
    text: 'I need assistance regarding my subscription or gem purchase.',
  },
];

export function LiveSupportChatScreen({ ticketId: propTicketId }: LiveSupportChatScreenProps) {
  const router = useRouter();
  const searchParams = useLocalSearchParams();
  const insets = useSafeAreaInsets();
  const currentUserId = useAuthStore((s) => s.user?.id);
  const { colors: themeColors, isLight } = useAppTheme();

  // Resolved ticket ID from props, query params, or active user tickets
  const paramTicketId = (searchParams.id as string) || propTicketId;
  const {
    data: myTickets,
    isLoading: isLoadingMyTickets,
    refetch: refetchTickets,
  } = useMyTickets();
  const { mutateAsync: createTicketMutation, isPending: isCreatingTicket } = useCreateTicket();

  // Find active open ticket if no ID was directly specified
  const activeOpenTicket = myTickets?.find(
    (t: any) => t.status === 'open' || t.status === 'pending',
  );
  const [createdTicketId, setCreatedTicketId] = useState<string | null>(null);
  const resolvedTicketId = paramTicketId || createdTicketId || activeOpenTicket?.id || null;

  // Ticket Details Query
  const {
    data: ticketDetails,
    isLoading: isLoadingTicket,
    refetch: refetchTicket,
  } = useTicketDetails(resolvedTicketId || '');

  // Messages Query (with Realtime Subscriptions)
  const { data: messages = [], refetch: refetchMessages } = useTicketMessages(
    resolvedTicketId || '',
  );

  // Send Message Mutation
  const { mutateAsync: sendMessageMutation, isPending: isSending } = useSendSupportMessage();
  const { mutateAsync: closeTicketMutation } = useCloseTicket();

  // Local Composer State
  const [inputText, setInputText] = useState('');
  const [attachedImageUri, setAttachedImageUri] = useState<string | null>(null);
  const [menuVisible, setMenuVisible] = useState(false);
  const flatListRef = useRef<FlatList>(null);

  // Auto-scroll on new messages
  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  }, [messages.length]);

  // Status bar immersion
  useEffect(() => {
    RNStatusBar.setHidden(true, 'fade');
    return () => {
      RNStatusBar.setHidden(false, 'fade');
    };
  }, []);

  const isTicketClosed = ticketDetails?.status === 'closed';

  // Format Date for Chat Divider Pill
  const getFormattedDate = (dateString?: string) => {
    const d = dateString ? new Date(dateString) : new Date();
    const options: Intl.DateTimeFormatOptions = {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    };
    return d.toLocaleDateString(undefined, options);
  };

  // ── Handlers ───────────────────────────────────────────────────────────────

  // Send Message
  const handleSend = async () => {
    const trimmed = inputText.trim();
    if (!trimmed && !attachedImageUri) return;

    Keyboard.dismiss();
    const msgToSend = attachedImageUri
      ? `${trimmed ? trimmed + '\n' : ''}[Image attached: ${attachedImageUri.split('/').pop()}]`
      : trimmed;

    setInputText('');
    setAttachedImageUri(null);

    try {
      let currentTicketId = resolvedTicketId;

      // Auto-create ticket if none exists yet
      if (!currentTicketId) {
        const newTicket = await createTicketMutation({
          category: 'General Inquiry',
          subject: msgToSend.slice(0, 50) || 'Support Chat',
          description: msgToSend,
        });

        if (newTicket?.id) {
          currentTicketId = newTicket.id;
          setCreatedTicketId(newTicket.id);
        } else {
          throw new Error('Could not initiate support conversation.');
        }
      }

      if (currentTicketId) {
        await sendMessageMutation({
          ticketId: currentTicketId,
          message: msgToSend,
        });
      }
    } catch (err: any) {
      Alert.alert(
        'Message Error',
        err.message || 'Unable to send your message. Please check your internet connection.',
      );
    }
  };

  // Quick Action / Preset clicked
  const handleQuickAction = async (action: (typeof QUICK_ACTIONS)[number]) => {
    if (action.type === 'action' && action.id === 'screenshot') {
      try {
        const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permissionResult.granted) {
          Alert.alert(
            'Permission Required',
            'Please allow access to your photos to attach a screenshot.',
          );
          return;
        }

        const result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ImagePicker.MediaTypeOptions.Images,
          allowsEditing: true,
          quality: 0.7,
        });

        if (!result.canceled && result.assets[0]?.uri) {
          const manipulated = await ImageManipulator.manipulateAsync(
            result.assets[0].uri,
            [{ resize: { width: 1024 } }],
            { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG },
          );
          setAttachedImageUri(manipulated.uri);
          if (!inputText.trim()) {
            setInputText('Attaching screenshot for review.');
          }
        }
      } catch {
        Alert.alert('Error', 'Unable to pick image.');
      }
    } else if (action.text) {
      setInputText(action.text);
    }
  };

  // Close Ticket Handler
  const handleCloseTicket = () => {
    if (!resolvedTicketId) return;
    setMenuVisible(false);

    Alert.alert(
      'Close Ticket',
      'Are you sure you want to mark this support conversation as resolved?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Close Conversation',
          style: 'destructive',
          onPress: async () => {
            try {
              await closeTicketMutation(resolvedTicketId);
              Alert.alert('Conversation Closed', 'Thank you for reaching out to support.');
            } catch (err: any) {
              Alert.alert('Error', err.message || 'Failed to close conversation.');
            }
          },
        },
      ],
    );
  };

  // Refresh Handler
  const handleRefresh = () => {
    setMenuVisible(false);
    refetchTickets();
    if (resolvedTicketId) {
      refetchTicket();
      refetchMessages();
    }
  };

  // Render individual chat message
  const renderMessageItem = ({ item }: { item: any }) => {
    const isMe = item.sender_id === currentUserId;
    const timeFormatted = new Date(item.created_at).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });

    if (isMe) {
      return (
        <View style={styles.userMessageRow}>
          <LinearGradient
            colors={['#8B5CF6', '#7C3AED']}
            end={{ x: 1, y: 1 }}
            start={{ x: 0, y: 0 }}
            style={styles.userBubble}
          >
            <Text style={styles.userMessageText}>{item.message}</Text>
            <View style={styles.userMessageFooter}>
              <Text style={styles.userMessageTime}>{timeFormatted}</Text>
              <CheckCheck color="rgba(255, 255, 255, 0.85)" size={13} style={{ marginLeft: 3 }} />
            </View>
          </LinearGradient>
        </View>
      );
    }

    return (
      <View style={styles.supportMessageRow}>
        <View style={styles.supportAvatarContainer}>
          <SupportRobotAvatar size={34} />
        </View>
        <View
          style={[
            styles.supportBubble,
            {
              backgroundColor: isLight ? themeColors.bg.surface : '#121024',
              borderColor: isLight ? themeColors.border.subtle : 'rgba(139, 60, 247, 0.18)',
            },
          ]}
        >
          <Text
            style={[
              styles.supportMessageText,
              { color: isLight ? themeColors.text.primary : '#F1F5F9' },
            ]}
          >
            {item.message}
          </Text>
          <Text
            style={[
              styles.supportMessageTime,
              { color: isLight ? themeColors.text.muted : '#7E7E94' },
            ]}
          >
            {timeFormatted}
          </Text>
        </View>
      </View>
    );
  };

  const isLoadingInitial =
    (isLoadingTicket || isLoadingMyTickets) && !resolvedTicketId && messages.length === 0;

  return (
    <View
      style={[styles.container, { backgroundColor: isLight ? themeColors.bg.void : '#03030A' }]}
    >
      <StatusBar hidden={true} />

      {/* ── Custom App Header ── */}
      <View
        style={[
          styles.header,
          {
            paddingTop: 14,
            backgroundColor: isLight ? themeColors.bg.void : '#03030A',
            borderBottomColor: isLight ? themeColors.border.subtle : 'rgba(255, 255, 255, 0.05)',
          },
        ]}
      >
        <TouchableOpacity
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          style={styles.backBtn}
          onPress={() => router.back()}
        >
          <ArrowLeft color={isLight ? themeColors.text.primary : '#FFFFFF'} size={24} />
        </TouchableOpacity>

        <View style={styles.headerTitleContainer}>
          <Text
            style={[
              styles.headerTitleText,
              { color: isLight ? themeColors.text.primary : '#FFFFFF' },
            ]}
          >
            Chat with Our Support Team
          </Text>
          <View style={styles.headerStatusRow}>
            <View style={styles.onlineDot} />
            <Text
              style={[
                styles.headerStatusText,
                { color: isLight ? themeColors.text.secondary : '#9E9EB2' },
              ]}
            >
              We're here to help you
            </Text>
          </View>
        </View>

        <TouchableOpacity
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          style={styles.menuBtn}
          onPress={() => setMenuVisible(true)}
        >
          <MoreVertical color={isLight ? themeColors.text.secondary : '#A8A8C0'} size={22} />
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 10 : 0}
        style={styles.keyboardContainer}
      >
        {/* ── Top Support Header Card ── */}
        <View style={styles.supportHeaderCardWrapper}>
          <LinearGradient
            colors={
              isLight
                ? (['#F3E8FF', '#FAF5FF', '#FFFFFF'] as const)
                : (['#181032', '#100B26', '#090716'] as const)
            }
            end={{ x: 1, y: 1 }}
            start={{ x: 0, y: 0 }}
            style={[
              styles.supportHeaderCard,
              { borderColor: isLight ? 'rgba(168, 85, 247, 0.25)' : 'rgba(147, 95, 248, 0.35)' },
            ]}
          >
            {/* Left Robot Avatar */}
            <View style={styles.supportHeaderAvatarBox}>
              <SupportRobotAvatar size={50} />
            </View>

            {/* Middle Info */}
            <View style={styles.supportHeaderTextBox}>
              <Text
                style={[
                  styles.supportHeaderTitle,
                  { color: isLight ? themeColors.text.primary : '#FFFFFF' },
                ]}
              >
                REAL LEVELING Support
              </Text>
              <View style={styles.supportOnlineRow}>
                <View style={styles.onlineDot} />
                <Text style={styles.supportOnlineText}>Online</Text>
              </View>
              <Text
                style={[
                  styles.supportHeaderSubtext,
                  { color: isLight ? themeColors.text.secondary : '#9E9EB2' },
                ]}
              >
                Typically replies within a few minutes
              </Text>
            </View>

            {/* Right Live Support Badge */}
            <LinearGradient
              colors={['#3B126E', '#240B48']}
              end={{ x: 1, y: 1 }}
              start={{ x: 0, y: 0 }}
              style={styles.liveSupportBadge}
            >
              <Zap color="#C084FC" fill="#C084FC" size={16} style={{ marginRight: 6 }} />
              <View>
                <Text style={styles.liveSupportBadgeTitle}>Live Support</Text>
                <Text style={styles.liveSupportBadgeSub}>Real People. Real Help</Text>
              </View>
            </LinearGradient>
          </LinearGradient>
        </View>

        {/* ── Messages List / Empty State ── */}
        {isLoadingInitial ? (
          <View style={styles.centerLoading}>
            <ActivityIndicator color="#A855F7" size="large" />
            <Text
              style={[
                styles.loadingText,
                { color: isLight ? themeColors.text.secondary : '#9E9EB2' },
              ]}
            >
              Connecting to Live Support...
            </Text>
          </View>
        ) : messages.length === 0 ? (
          /* ── Professional Empty State ── */
          <ScrollView
            contentContainerStyle={styles.emptyStateContainer}
            showsVerticalScrollIndicator={false}
          >
            {/* Centered Date Pill */}
            <View
              style={[
                styles.datePill,
                {
                  backgroundColor: isLight ? themeColors.bg.surface : '#0F0C1E',
                  borderColor: isLight ? themeColors.border.subtle : 'rgba(139, 60, 247, 0.25)',
                },
              ]}
            >
              <Text
                style={[
                  styles.datePillText,
                  { color: isLight ? themeColors.text.secondary : '#A78BFA' },
                ]}
              >
                {getFormattedDate()}
              </Text>
            </View>

            <View style={styles.emptyStateHero}>
              <SupportRobotAvatar size={70} />
              <Text
                style={[
                  styles.emptyStateTitle,
                  { color: isLight ? themeColors.text.primary : '#FFFFFF' },
                ]}
              >
                How can we help you?
              </Text>
              <Text
                style={[
                  styles.emptyStateDesc,
                  { color: isLight ? themeColors.text.secondary : '#9E9EB2' },
                ]}
              >
                Send us a message and our support team will assist you with any questions or account
                inquiries.
              </Text>
            </View>

            <View style={styles.starterGrid}>
              <Text
                style={[
                  styles.starterSectionTitle,
                  { color: isLight ? themeColors.text.secondary : '#7E7E94' },
                ]}
              >
                Suggested topics:
              </Text>
              <View style={styles.starterChipsRow}>
                {QUICK_ACTIONS.map((action) => {
                  const IconComp = action.icon;
                  return (
                    <TouchableOpacity
                      key={action.id}
                      activeOpacity={0.75}
                      style={[
                        styles.starterChip,
                        {
                          backgroundColor: isLight ? themeColors.bg.surface : '#0C0A16',
                          borderColor: isLight
                            ? themeColors.border.subtle
                            : 'rgba(139, 60, 247, 0.3)',
                        },
                      ]}
                      onPress={() => handleQuickAction(action)}
                    >
                      <IconComp color="#A855F7" size={15} />
                      <Text
                        style={[styles.starterChipText, { color: isLight ? '#7C3AED' : '#DDD6FE' }]}
                      >
                        {action.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          </ScrollView>
        ) : (
          /* ── Real Message List ── */
          <FlatList
            ref={flatListRef}
            ListHeaderComponent={
              <View style={styles.datePillContainer}>
                <View
                  style={[
                    styles.datePill,
                    {
                      backgroundColor: isLight ? themeColors.bg.surface : '#0F0C1E',
                      borderColor: isLight ? themeColors.border.subtle : 'rgba(139, 60, 247, 0.25)',
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.datePillText,
                      { color: isLight ? themeColors.text.secondary : '#A78BFA' },
                    ]}
                  >
                    {getFormattedDate(messages[0]?.created_at)}
                  </Text>
                </View>
              </View>
            }
            contentContainerStyle={styles.messagesListContent}
            data={messages}
            keyExtractor={(item) => item.id}
            renderItem={renderMessageItem}
            showsVerticalScrollIndicator={false}
            onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: false })}
            onLayout={() => flatListRef.current?.scrollToEnd({ animated: false })}
          />
        )}

        {/* ── Quick Action Chips Row ── */}
        <View
          style={[
            styles.quickActionsContainer,
            {
              backgroundColor: isLight ? themeColors.bg.void : '#03030A',
              borderTopColor: isLight ? themeColors.border.subtle : 'rgba(255, 255, 255, 0.04)',
            },
          ]}
        >
          <ScrollView
            horizontal
            contentContainerStyle={styles.quickActionsScroll}
            showsHorizontalScrollIndicator={false}
          >
            {QUICK_ACTIONS.map((action) => {
              const IconComp = action.icon;
              return (
                <TouchableOpacity
                  key={action.id}
                  activeOpacity={0.7}
                  style={[
                    styles.quickActionPill,
                    {
                      backgroundColor: isLight ? themeColors.bg.surface : '#0C0A16',
                      borderColor: isLight ? themeColors.border.subtle : 'rgba(139, 60, 247, 0.28)',
                    },
                  ]}
                  onPress={() => handleQuickAction(action)}
                >
                  <IconComp color="#A855F7" size={14} style={{ marginRight: 6 }} />
                  <Text
                    style={[
                      styles.quickActionText,
                      { color: isLight ? themeColors.text.primary : '#E2E8F0' },
                    ]}
                  >
                    {action.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* ── Attached Screenshot Preview ── */}
        {attachedImageUri && (
          <View style={styles.attachmentPreviewRow}>
            <Text numberOfLines={1} style={styles.attachmentText}>
              📷 Screenshot attached
            </Text>
            <TouchableOpacity onPress={() => setAttachedImageUri(null)}>
              <X color="#A855F7" size={16} />
            </TouchableOpacity>
          </View>
        )}

        {/* ── Message Composer ── */}
        <View
          style={[
            styles.composerSection,
            {
              paddingBottom: Math.max(insets.bottom, 10),
              backgroundColor: isLight ? themeColors.bg.void : '#03030A',
            },
          ]}
        >
          {isTicketClosed ? (
            <View
              style={[
                styles.closedNoticeBox,
                { backgroundColor: isLight ? themeColors.bg.surface : '#121024' },
              ]}
            >
              <Text
                style={[
                  styles.closedNoticeText,
                  { color: isLight ? themeColors.text.secondary : '#9E9EB2' },
                ]}
              >
                This conversation has been closed. Start a new session from Help & Support if you
                need further assistance.
              </Text>
            </View>
          ) : (
            <View style={styles.composerRow}>
              {/* Attachment Button */}
              <TouchableOpacity
                activeOpacity={0.75}
                style={[
                  styles.attachmentButton,
                  {
                    backgroundColor: isLight ? themeColors.bg.surface : '#0C0A16',
                    borderColor: isLight ? themeColors.border.subtle : 'rgba(139, 60, 247, 0.25)',
                  },
                ]}
                onPress={() => QUICK_ACTIONS[0] && handleQuickAction(QUICK_ACTIONS[0])}
              >
                <Paperclip color="#C084FC" size={20} />
              </TouchableOpacity>

              {/* Text Input Pill */}
              <View
                style={[
                  styles.inputPillContainer,
                  {
                    backgroundColor: isLight ? themeColors.bg.surface : '#0C0A16',
                    borderColor: isLight ? 'rgba(139, 60, 247, 0.3)' : 'rgba(139, 60, 247, 0.35)',
                  },
                ]}
              >
                <TextInput
                  multiline
                  editable={!isSending && !isCreatingTicket}
                  maxLength={2000}
                  placeholder="Type a message..."
                  placeholderTextColor={isLight ? '#94A3B8' : '#7E7E94'}
                  style={[
                    styles.composerTextInput,
                    { color: isLight ? themeColors.text.primary : '#FFFFFF' },
                  ]}
                  value={inputText}
                  onChangeText={setInputText}
                />
                <TouchableOpacity
                  style={styles.emojiBtn}
                  onPress={() => setInputText((prev) => prev + ' 👋')}
                >
                  <Smile color={isLight ? '#94A3B8' : '#7E7E94'} size={20} />
                </TouchableOpacity>
              </View>

              {/* Send Button */}
              <TouchableOpacity
                activeOpacity={0.8}
                disabled={(!inputText.trim() && !attachedImageUri) || isSending || isCreatingTicket}
                style={[
                  styles.sendButton,
                  (!inputText.trim() && !attachedImageUri) || isSending || isCreatingTicket
                    ? styles.sendButtonDisabled
                    : styles.sendButtonActive,
                ]}
                onPress={handleSend}
              >
                {isSending || isCreatingTicket ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Send color="#FFFFFF" size={18} />
                )}
              </TouchableOpacity>
            </View>
          )}

          {/* Bottom Security Notice */}
          <View style={styles.securityNoticeRow}>
            <ShieldCheck color="#A855F7" size={14} style={{ marginRight: 5 }} />
            <Text
              style={[
                styles.securityNoticeText,
                { color: isLight ? themeColors.text.muted : '#7E7E94' },
              ]}
            >
              Your conversation is secure and private.
            </Text>
          </View>
        </View>
      </KeyboardAvoidingView>

      {/* ── Three-Dot Menu Modal ── */}
      <Modal
        animationType="fade"
        transparent={true}
        visible={menuVisible}
        onRequestClose={() => setMenuVisible(false)}
      >
        <TouchableOpacity
          activeOpacity={1}
          style={styles.menuOverlay}
          onPress={() => setMenuVisible(false)}
        >
          <View
            style={[
              styles.menuDropdown,
              {
                top: (insets.top || 16) + 48,
                backgroundColor: isLight ? themeColors.bg.surface : '#121024',
                borderColor: isLight ? themeColors.border.subtle : 'rgba(147, 95, 248, 0.35)',
              },
            ]}
          >
            <TouchableOpacity style={styles.menuItem} onPress={handleRefresh}>
              <RefreshCw color="#A855F7" size={16} style={{ marginRight: 10 }} />
              <Text
                style={[
                  styles.menuItemText,
                  { color: isLight ? themeColors.text.primary : '#FFFFFF' },
                ]}
              >
                Refresh Conversation
              </Text>
            </TouchableOpacity>

            {!isTicketClosed && resolvedTicketId && (
              <TouchableOpacity style={styles.menuItem} onPress={handleCloseTicket}>
                <XCircle color="#EF4444" size={16} style={{ marginRight: 10 }} />
                <Text style={[styles.menuItemText, { color: '#EF4444' }]}>Close Ticket</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => {
                setMenuVisible(false);
                router.push('/(app)/profile/support');
              }}
            >
              <HelpCircle color="#A855F7" size={16} style={{ marginRight: 10 }} />
              <Text
                style={[
                  styles.menuItemText,
                  { color: isLight ? themeColors.text.primary : '#FFFFFF' },
                ]}
              >
                Help Center FAQs
              </Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#03030A',
  },
  keyboardContainer: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 10,
    backgroundColor: '#03030A',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.05)',
  },
  backBtn: {
    padding: 6,
    marginLeft: -4,
  },
  headerTitleContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleText: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 16,
    color: '#FFFFFF',
    letterSpacing: 0.2,
  },
  headerStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
    gap: 5,
  },
  onlineDot: {
    width: 6.5,
    height: 6.5,
    borderRadius: 3.5,
    backgroundColor: '#22C55E',
  },
  headerStatusText: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 11,
    color: '#9E9EB2',
  },
  menuBtn: {
    padding: 6,
    marginRight: -4,
  },

  // ── Support Header Card ──
  supportHeaderCardWrapper: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 6,
  },
  supportHeaderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(147, 95, 248, 0.35)',
  },
  supportHeaderAvatarBox: {
    marginRight: 12,
  },
  supportHeaderTextBox: {
    flex: 1,
  },
  supportHeaderTitle: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 14.5,
    color: '#FFFFFF',
    marginBottom: 2,
  },
  supportOnlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 2,
  },
  supportOnlineText: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 11,
    color: '#22C55E',
  },
  supportHeaderSubtext: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 10.5,
    color: '#9E9EB2',
  },
  liveSupportBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(192, 132, 252, 0.35)',
  },
  liveSupportBadgeTitle: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 11,
    color: '#FFFFFF',
    lineHeight: 13,
  },
  liveSupportBadgeSub: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 8.5,
    color: '#DDD6FE',
    lineHeight: 11,
  },

  // ── Messages Content ──
  messagesListContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 16,
  },
  datePillContainer: {
    alignItems: 'center',
    marginVertical: 12,
  },
  datePill: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  datePillText: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 11,
    color: '#8A8A9E',
  },
  centerLoading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  loadingText: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 13,
    color: '#9E9EB2',
  },

  // ── Support Message Row ──
  supportMessageRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 14,
    maxWidth: '85%',
  },
  supportAvatarContainer: {
    marginRight: 8,
    marginTop: 2,
  },
  supportBubble: {
    backgroundColor: '#121024',
    borderWidth: 1,
    borderColor: 'rgba(139, 60, 247, 0.18)',
    borderRadius: 18,
    borderTopLeftRadius: 4,
    padding: 13,
  },
  supportMessageText: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 14,
    color: '#F1F5F9',
    lineHeight: 20,
  },
  supportMessageTime: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 10,
    color: '#7E7E94',
    marginTop: 5,
  },

  // ── User Message Row ──
  userMessageRow: {
    alignSelf: 'flex-end',
    maxWidth: '85%',
    marginBottom: 14,
  },
  userBubble: {
    borderRadius: 18,
    borderBottomRightRadius: 4,
    padding: 13,
  },
  userMessageText: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 14,
    color: '#FFFFFF',
    lineHeight: 20,
  },
  userMessageFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: 5,
  },
  userMessageTime: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 10,
    color: 'rgba(255, 255, 255, 0.75)',
  },

  // ── Empty State ──
  emptyStateContainer: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 30,
    alignItems: 'center',
  },
  emptyStateHero: {
    alignItems: 'center',
    marginTop: 24,
    marginBottom: 28,
  },
  emptyStateTitle: {
    fontFamily: fontFamily.inter.bold,
    fontSize: 18,
    color: '#FFFFFF',
    marginTop: 14,
    marginBottom: 6,
  },
  emptyStateDesc: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 13,
    color: '#9E9EB2',
    textAlign: 'center',
    lineHeight: 19,
    paddingHorizontal: 16,
  },
  starterGrid: {
    width: '100%',
  },
  starterSectionTitle: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 12,
    color: '#7E7E94',
    marginBottom: 10,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  starterChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  starterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0C0A16',
    borderWidth: 1,
    borderColor: 'rgba(139, 60, 247, 0.3)',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    gap: 8,
  },
  starterChipText: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 12.5,
    color: '#DDD6FE',
  },

  // ── Quick Actions ──
  quickActionsContainer: {
    paddingVertical: 6,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.04)',
    backgroundColor: '#03030A',
  },
  quickActionsScroll: {
    paddingHorizontal: 16,
    gap: 8,
  },
  quickActionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0C0A16',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(139, 60, 247, 0.28)',
    paddingVertical: 7,
    paddingHorizontal: 12,
  },
  quickActionText: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 11.5,
    color: '#E2E8F0',
  },
  attachmentPreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(168, 85, 247, 0.12)',
    paddingHorizontal: 16,
    paddingVertical: 6,
    marginHorizontal: 16,
    borderRadius: 8,
    marginBottom: 4,
  },
  attachmentText: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 12,
    color: '#D8B4FE',
  },

  // ── Message Composer ──
  composerSection: {
    paddingHorizontal: 16,
    paddingTop: 8,
    backgroundColor: '#03030A',
  },
  composerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  attachmentButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#0C0A16',
    borderWidth: 1,
    borderColor: 'rgba(139, 60, 247, 0.25)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  inputPillContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0C0A16',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(139, 60, 247, 0.35)',
    paddingHorizontal: 14,
    minHeight: 44,
    maxHeight: 100,
  },
  composerTextInput: {
    flex: 1,
    fontFamily: fontFamily.inter.regular,
    fontSize: 14,
    color: '#FFFFFF',
    paddingVertical: 8,
  },
  emojiBtn: {
    padding: 4,
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendButtonActive: {
    backgroundColor: '#8B5CF6',
  },
  sendButtonDisabled: {
    backgroundColor: '#2A1F45',
    opacity: 0.6,
  },
  closedNoticeBox: {
    padding: 12,
    backgroundColor: '#121024',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  closedNoticeText: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 12,
    color: '#9E9EB2',
    textAlign: 'center',
    lineHeight: 17,
  },
  securityNoticeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
    marginBottom: 4,
  },
  securityNoticeText: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 11,
    color: '#7E7E94',
  },

  // ── Three-Dot Dropdown Menu ──
  menuOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  menuDropdown: {
    position: 'absolute',
    right: 16,
    width: 200,
    backgroundColor: '#121024',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(147, 95, 248, 0.35)',
    paddingVertical: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 8,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  menuItemText: {
    fontFamily: fontFamily.inter.semiBold,
    fontSize: 13,
    color: '#FFFFFF',
  },
});
