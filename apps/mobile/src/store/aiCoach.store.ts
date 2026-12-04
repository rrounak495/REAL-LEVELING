import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { mmkvZustandStorage } from '@/lib/storage';
import { AICoachService, type ChatHistoryItem } from '@/services/AICoachService';

export interface CoachMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
  isError?: boolean;
}

interface AICoachState {
  messages: CoachMessage[];
  isTyping: boolean;
  isStreaming: boolean;
  error: string | null;
  lastFailedPrompt: string | null;

  sendMessage: (text: string, isRetry?: boolean) => Promise<boolean>;
  stopGeneration: () => void;
  retryLastMessage: () => Promise<boolean>;
  clearMessages: () => void;
}

let activeAbortController: AbortController | null = null;
let activeFlushTimeout: ReturnType<typeof setTimeout> | null = null;
let activeFlushBuffer: (() => void) | null = null;

export const useAICoachStore = create<AICoachState>()(
  persist(
    (set, get) => ({
      messages: [],
      isTyping: false,
      isStreaming: false,
      error: null,
      lastFailedPrompt: null,

      stopGeneration: () => {
        if (activeFlushTimeout) {
          clearTimeout(activeFlushTimeout);
          activeFlushTimeout = null;
        }
        // Flush any already-buffered tokens before setting signal.aborted
        if (activeFlushBuffer) {
          activeFlushBuffer();
          activeFlushBuffer = null;
        }
        if (activeAbortController) {
          activeAbortController.abort();
          activeAbortController = null;
        }
        set({
          isTyping: false,
          isStreaming: false,
          error: null,
          lastFailedPrompt: null,
        });
      },

      sendMessage: async (text: string, isRetry = false) => {
        const trimmed = text.trim();
        if (!trimmed || get().isTyping || get().isStreaming) return false;

        if (activeAbortController) {
          activeAbortController.abort();
          activeAbortController = null;
        }
        if (activeFlushTimeout) {
          clearTimeout(activeFlushTimeout);
          activeFlushTimeout = null;
        }

        const controller = new AbortController();
        activeAbortController = controller;

        const currentMessages = get().messages;
        const lastMsg = currentMessages[currentMessages.length - 1];

        let userMessageId: string;
        let updatedMessages: CoachMessage[];

        // If retry and last message in store was this user prompt, reuse it and clear isError
        if (isRetry && lastMsg && lastMsg.role === 'user' && lastMsg.content === trimmed) {
          userMessageId = lastMsg.id;
          updatedMessages = currentMessages.map((m) =>
            m.id === userMessageId ? { ...m, isError: false } : m,
          );
        } else {
          userMessageId = `user_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
          const userMessage: CoachMessage = {
            id: userMessageId,
            role: 'user',
            content: trimmed,
            createdAt: Date.now(),
          };
          updatedMessages = [...currentMessages, userMessage];
        }

        // Build strictly alternating user -> assistant history from past completed turns only
        const history: ChatHistoryItem[] = [];
        const pastCompleted = currentMessages.filter((m) => !m.isError && m.id !== userMessageId);
        for (let i = 0; i < pastCompleted.length; i++) {
          const msg = pastCompleted[i];
          if (!msg) continue;
          if (msg.role === 'user') {
            const next = pastCompleted[i + 1];
            if (next && next.role === 'assistant' && !next.isError && next.content) {
              history.push({ role: 'user', content: msg.content });
              history.push({ role: 'assistant', content: next.content });
              i++;
            }
          }
        }

        const trimmedHistory = history.slice(-10);

        // Set typing & streaming to true (UI shows "Thinking..." until first token, Stop until complete)
        set({
          messages: updatedMessages,
          isTyping: true,
          isStreaming: true,
          error: null,
          lastFailedPrompt: null,
        });

        const assistantMessageId = `assistant_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
        let hasReceivedFirstToken = false;
        let bufferToken = '';
        let requestFlushTimer: ReturnType<typeof setTimeout> | null = null;

        const clearRequestFlushTimer = () => {
          if (requestFlushTimer) {
            if (activeFlushTimeout === requestFlushTimer) {
              activeFlushTimeout = null;
            }
            clearTimeout(requestFlushTimer);
            requestFlushTimer = null;
          }
        };

        const flushBuffer = () => {
          if (controller.signal.aborted || !bufferToken) {
            bufferToken = '';
            return;
          }
          const pending = bufferToken;
          bufferToken = '';
          set((state) => ({
            messages: state.messages.map((m) =>
              m.id === assistantMessageId ? { ...m, content: m.content + pending } : m,
            ),
          }));
        };
        activeFlushBuffer = flushBuffer;

        let response;
        try {
          response = await AICoachService.sendMessageStream(
            trimmed,
            trimmedHistory,
            {
              onToken: (token: string) => {
                if (controller.signal.aborted) return;
                if (!hasReceivedFirstToken) {
                  hasReceivedFirstToken = true;
                  // FIRST TOKEN ARRIVED:
                  // Hide "Thinking..." indicator immediately, and initialize assistant message bubble
                  set((state) => ({
                    isTyping: false,
                    messages: [
                      ...state.messages,
                      {
                        id: assistantMessageId,
                        role: 'assistant',
                        content: token,
                        createdAt: Date.now(),
                      },
                    ],
                  }));
                } else {
                  // SUBSEQUENT TOKENS:
                  // Buffer tokens and flush with ~40ms micro-throttle to prevent JS thread starvation
                  bufferToken += token;
                  if (!requestFlushTimer) {
                    requestFlushTimer = setTimeout(() => {
                      requestFlushTimer = null;
                      activeFlushTimeout = null;
                      flushBuffer();
                    }, 40);
                    activeFlushTimeout = requestFlushTimer;
                  }
                }
              },
              onComplete: (fullReply: string) => {
                clearRequestFlushTimer();
                if (controller.signal.aborted) return;
                set((state) => ({
                  isTyping: false,
                  isStreaming: false,
                  messages: state.messages.map((m) =>
                    m.id === assistantMessageId ? { ...m, content: fullReply } : m,
                  ),
                }));
              },
              onError: () => {
                clearRequestFlushTimer();
              },
            },
            controller.signal,
          );
        } catch (streamErr: any) {
          if (controller.signal.aborted || streamErr?.name === 'AbortError') {
            response = { success: false, error: 'Request was cancelled', isRecoverable: true };
          } else {
            response = {
              success: false,
              error: streamErr?.message || 'Network error occurred.',
              isRecoverable: true,
            };
          }
        }

        clearRequestFlushTimer();
        if (!controller.signal.aborted) {
          flushBuffer();
        }
        if (activeFlushBuffer === flushBuffer) {
          activeFlushBuffer = null;
        }

        const isStillCurrentRequest = activeAbortController === controller;
        if (isStillCurrentRequest) {
          activeAbortController = null;
        }

        // Handle cancellation cleanly: do not show error banner or clobber a newer active request
        if (controller.signal.aborted || response?.error === 'Request was cancelled') {
          if (isStillCurrentRequest || !activeAbortController) {
            set({
              isTyping: false,
              isStreaming: false,
              error: null,
              lastFailedPrompt: null,
            });
          }
          return false;
        }

        if (response.success && response.reply) {
          // Finalize state
          set((state) => {
            const exists = state.messages.some((m) => m.id === assistantMessageId);
            if (!exists) {
              return {
                isTyping: false,
                isStreaming: false,
                messages: [
                  ...state.messages,
                  {
                    id: assistantMessageId,
                    role: 'assistant',
                    content: response.reply!,
                    createdAt: Date.now(),
                  },
                ],
                error: null,
              };
            }
            return { isTyping: false, isStreaming: false, error: null };
          });
          return true;
        } else {
          const errorMessage = response.error || 'Failed to get response from AI Coach.';
          // Mark the failed user message with isError so it does not poison subsequent history
          set((state) => ({
            messages: state.messages
              .filter((m) => m.id !== assistantMessageId) // remove incomplete assistant message if error occurred
              .map((m) => (m.id === userMessageId ? { ...m, isError: true } : m)),
            isTyping: false,
            isStreaming: false,
            error: errorMessage,
            lastFailedPrompt: trimmed,
          }));
          return false;
        }
      },

      retryLastMessage: async () => {
        const lastPrompt = get().lastFailedPrompt;
        if (!lastPrompt || get().isTyping || get().isStreaming) return false;
        return get().sendMessage(lastPrompt, true);
      },

      clearMessages: () => {
        if (activeAbortController) {
          activeAbortController.abort();
          activeAbortController = null;
        }
        if (activeFlushTimeout) {
          clearTimeout(activeFlushTimeout);
          activeFlushTimeout = null;
        }
        activeFlushBuffer = null;
        set({
          messages: [],
          isTyping: false,
          isStreaming: false,
          error: null,
          lastFailedPrompt: null,
        });
      },
    }),
    {
      name: 'real-leveling-ai-coach-v2', // Bumped storage key
      version: 2, // Bumped version to invalidate legacy Hunter chat logs
      storage: createJSONStorage(() => mmkvZustandStorage),
      partialize: (state) => ({
        messages: state.messages.filter((m) => !m.isError),
      }),
      migrate: (persistedState: any, version: number) => {
        // Discard any persisted chat messages created before version 2
        if (!version || version < 2) {
          return {
            messages: [],
            isTyping: false,
            error: null,
            lastFailedPrompt: null,
          };
        }
        return persistedState;
      },
      onRehydrateStorage: () => (state) => {
        if (state && Array.isArray(state.messages)) {
          // Extra guard on hydration: discard messages from legacy RPG Hunter lore without wiping normal fitness/habit words
          const hasOldHunterLore = state.messages.some((m) =>
            /\bhunter\b.*\brank\s*e\b|\bsystem\s+directive\b|\bhunter\s+dossier\b/i.test(m.content),
          );
          if (hasOldHunterLore) {
            state.messages = [];
            state.error = null;
            state.lastFailedPrompt = null;
          }
        }
      },
    },
  ),
);
