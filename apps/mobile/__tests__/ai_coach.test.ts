/**
 * apps/mobile/__tests__/ai_coach.test.ts
 *
 * Standalone TypeScript Test Suite for Gemini AI Coach:
 * 1. AICoachService input validation & error mapping
 * 2. Payload sanitization & history slicing
 * 3. Rate-limiting & recoverable error handling
 * 4. useAICoachStore state management & duplicate send prevention
 * 5. Secret leak prevention check (confirming no GEMINI_API_KEY in client code)
 */

(globalThis as any).__DEV__ = true;
process.env.EXPO_OS = 'android';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const EventEmitter = require('events').EventEmitter;
(globalThis as any).expo = {
  EventEmitter,
  modules: {},
};

// Intercept native modules in standalone Node.js test environment
// eslint-disable-next-line @typescript-eslint/no-require-imports
const Module = require('module');
const origRequire = Module.prototype.require;
Module.prototype.require = function (id: string) {
  if (id === 'react-native') {
    return {
      Platform: { OS: 'android', select: (objs: any) => objs.android ?? objs.default },
      AppState: { addEventListener: () => ({ remove: () => {} }) },
      NativeModules: {},
      EventEmitter,
      NativeEventEmitter: EventEmitter,
    };
  }
  if (id === 'expo-secure-store') {
    const mem = new Map<string, string>();
    return {
      getItemAsync: async (k: string) => mem.get(k) ?? null,
      setItemAsync: async (k: string, v: string) => {
        mem.set(k, String(v));
      },
      deleteItemAsync: async (k: string) => {
        mem.delete(k);
      },
    };
  }
  if (id === '@react-native-async-storage/async-storage') {
    const mem = new Map<string, string>();
    return {
      getItem: async (k: string) => mem.get(k) ?? null,
      setItem: async (k: string, v: string) => {
        mem.set(k, String(v));
      },
      removeItem: async (k: string) => {
        mem.delete(k);
      },
      clear: async () => {
        mem.clear();
      },
    };
  }
  return origRequire.apply(this, arguments as any);
};

declare const __dirname: string;

// Polyfill window.localStorage and environment variables for standalone Node/tsx test environment
if (typeof (globalThis as any).window === 'undefined') {
  const memoryStore = new Map<string, string>();
  (globalThis as any).window = {
    localStorage: {
      getItem: (key: string) => memoryStore.get(key) ?? null,
      setItem: (key: string, val: string) => memoryStore.set(key, String(val)),
      removeItem: (key: string) => memoryStore.delete(key),
      clear: () => memoryStore.clear(),
    },
  };
}

process.env.EXPO_PUBLIC_SUPABASE_URL =
  process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://xshqlmiavazspsxmjsvk.supabase.co';
process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhzaHFsbWlhdmF6c3BzeG1qc3ZrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODU1MTU0NTcsImV4cCI6MjEwMTA5MTQ1N30.xQ12DM26wJhm-pK0-N_044W862w4jtF_cSjnETNS0Cs';
process.env.EXPO_PUBLIC_APP_ENV = process.env.EXPO_PUBLIC_APP_ENV || 'development';

function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(`[TEST FAILURE] ${message}`);
  }
}

function assertEqual<T>(actual: T, expected: T, message: string) {
  if (actual !== expected) {
    throw new Error(`[TEST FAILURE] ${message} — Expected: ${expected}, Got: ${actual}`);
  }
}

async function runTests() {
  console.log('🧪 Starting AI Coach Test Suite...\n');
  let passed = 0;

  // Dynamically import modules after env vars are populated
  const { AICoachService } = require('../src/services/AICoachService');
  const { useAICoachStore } = require('../src/store/aiCoach.store');
  const { supabase } = require('../src/lib/supabase');

  // Test 1: Empty or whitespace input rejection
  {
    console.log('▶ Test 1: Empty and whitespace input rejection');
    const res1 = await AICoachService.sendMessage('');
    assert(!res1.success, 'Empty string should fail');
    assertEqual(res1.error, 'Message cannot be empty.', 'Empty string error message');

    const res2 = await AICoachService.sendMessage('    \n\t  ');
    assert(!res2.success, 'Whitespace string should fail');
    assertEqual(res2.error, 'Message cannot be empty.', 'Whitespace error message');
    console.log('  ✓ Passed\n');
    passed++;
  }

  // Test 2: Verify Supabase Edge Function invocation with history
  {
    console.log('▶ Test 2: Edge Function invocation payload format');
    let capturedFunctionName = '';
    let capturedBody: any = null;

    // Mock supabase.functions via Object.defineProperty to handle getter property
    const mockInvoke = async (fnName: string, options: any) => {
      capturedFunctionName = fnName;
      capturedBody = options?.body;
      return {
        data: { success: true, reply: 'Focus on discipline, Hunter.' },
        error: null,
      };
    };

    const _originalFunctions = Object.getOwnPropertyDescriptor(
      Object.getPrototypeOf(supabase),
      'functions',
    );

    Object.defineProperty(supabase, 'functions', {
      value: { invoke: mockInvoke },
      configurable: true,
      writable: true,
    });

    const history = [
      { role: 'user' as const, content: 'Hi' },
      { role: 'assistant' as const, content: 'Greetings' },
    ];

    const result = await AICoachService.sendMessage('What is my next workout?', history);

    assertEqual(capturedFunctionName, 'ai-coach', 'Edge Function target name');
    assertEqual(capturedBody?.message, 'What is my next workout?', 'Trimmed message in payload');
    assertEqual(capturedBody?.history?.length, 2, 'History passed correctly');
    assert(result.success, 'Service should report success');
    assertEqual(result.reply, 'Focus on discipline, Hunter.', 'Reply mapped correctly');
    console.log('  ✓ Passed\n');
    passed++;
  }

  // Test 3: Rate limit (429) & error handling
  {
    console.log('▶ Test 3: Rate limiting (429) error recovery');
    Object.defineProperty(supabase, 'functions', {
      value: {
        invoke: async () => ({
          data: null,
          error: new Error('Edge Function returned 429: Rate limit exceeded'),
        }),
      },
      configurable: true,
      writable: true,
    });

    const result = await AICoachService.sendMessage('Quick advice');
    assert(!result.success, 'Should fail on 429');
    assert(result.error?.includes('AI Coach is busy') ?? false, 'Friendly rate-limit message');
    assert(result.isRecoverable === true, 'Rate limit should be recoverable');

    console.log('  ✓ Passed\n');
    passed++;
  }

  // Test 4: useAICoachStore conversation flow & duplicate send prevention
  {
    console.log('▶ Test 4: useAICoachStore state & concurrency guard');
    useAICoachStore.getState().clearMessages();
    assertEqual(useAICoachStore.getState().messages.length, 0, 'Store cleared');

    let resolvePending: any;
    const pendingPromise = new Promise((resolve) => {
      resolvePending = resolve;
    });

    Object.defineProperty(supabase, 'functions', {
      value: {
        invoke: () => pendingPromise,
      },
      configurable: true,
      writable: true,
    });

    // Send first message
    const sendPromise1 = useAICoachStore.getState().sendMessage('Routine advice');
    assert(useAICoachStore.getState().isTyping, 'Store should be in typing state');
    assertEqual(useAICoachStore.getState().messages.length, 1, 'Optimistic user message appended');

    // Attempt second send while first is pending
    const sendPromise2 = await useAICoachStore.getState().sendMessage('Duplicate send attempt');
    assert(!sendPromise2, 'Second send must be blocked while typing is true');
    assertEqual(useAICoachStore.getState().messages.length, 1, 'No second message appended');

    // Resolve first request
    resolvePending({
      data: { success: true, reply: 'Complete 3 sets of 20 pushups.' },
      error: null,
    });
    await sendPromise1;

    assert(!useAICoachStore.getState().isTyping, 'Typing finished');
    assertEqual(
      useAICoachStore.getState().messages.length,
      2,
      'User + Assistant messages in store',
    );
    assertEqual(
      useAICoachStore.getState().messages[1]?.content,
      'Complete 3 sets of 20 pushups.',
      'Assistant content',
    );

    console.log('  ✓ Passed\n');
    passed++;
  }

  // Test 5: Client security check — Ensure NO GEMINI_API_KEY is in mobile client
  {
    console.log('▶ Test 5: Client bundle security — Zero Gemini keys in client code');
    const fs = require('fs');
    const path = require('path');
    const mobileSrcDir = path.resolve(__dirname, '../src');
    const appDir = path.resolve(__dirname, '../app');

    function scanFiles(dir: string): string[] {
      let results: string[] = [];
      const list = fs.readdirSync(dir, { withFileTypes: true });
      for (const item of list) {
        const full = path.join(dir, item.name);
        if (item.isDirectory()) {
          results = results.concat(scanFiles(full));
        } else if (/\.(tsx?|jsx?|json)$/.test(item.name)) {
          results.push(full);
        }
      }
      return results;
    }

    const allClientFiles = scanFiles(mobileSrcDir).concat(scanFiles(appDir));
    let violations: string[] = [];

    for (const file of allClientFiles) {
      const content = fs.readFileSync(file, 'utf8');
      if (content.includes('AIzaSy') || content.includes('GEMINI_API_KEY')) {
        violations.push(file);
      }
    }

    assertEqual(
      violations.length,
      0,
      `No client file must contain GEMINI_API_KEY or Google API keys: ${violations.join(', ')}`,
    );
    console.log(
      '  ✓ Passed (0 API keys exposed across ' + allClientFiles.length + ' client files)\n',
    );
    passed++;
  }

  // Test 6: Retry flow avoids duplicating user messages
  {
    console.log('▶ Test 6: Retry flow deduplication');
    useAICoachStore.getState().clearMessages();

    let attemptCount = 0;
    Object.defineProperty(supabase, 'functions', {
      value: {
        invoke: async () => {
          attemptCount++;
          if (attemptCount === 1) {
            return { data: null, error: new Error('Network timeout') };
          }
          return { data: { success: true, reply: 'Hydration protocol activated.' }, error: null };
        },
      },
      configurable: true,
      writable: true,
    });

    const sendRes = await useAICoachStore.getState().sendMessage('Drink water prompt');
    assert(!sendRes, 'First send should fail');
    assertEqual(
      useAICoachStore.getState().messages.length,
      1,
      'Only 1 user message after initial failure',
    );
    assertEqual(
      useAICoachStore.getState().lastFailedPrompt,
      'Drink water prompt',
      'Failed prompt stored',
    );

    // Retry
    const retryRes = await useAICoachStore.getState().retryLastMessage();
    assert(retryRes, 'Retry should succeed');
    assertEqual(
      useAICoachStore.getState().messages.length,
      2,
      'No duplicate user bubble created on retry',
    );
    assertEqual(useAICoachStore.getState().messages[0].role, 'user', 'First message is user');
    assertEqual(
      useAICoachStore.getState().messages[1].role,
      'assistant',
      'Second message is assistant',
    );
    assertEqual(
      useAICoachStore.getState().messages[1].content,
      'Hydration protocol activated.',
      'Assistant response',
    );

    console.log('  ✓ Passed\n');
    passed++;
  }

  // Test 7: History poisoning prevention — failed turns are excluded from future prompt history
  {
    console.log('▶ Test 7: History poisoning prevention & strict alternation');
    useAICoachStore.getState().clearMessages();

    let capturedHistory: any[] = [];
    Object.defineProperty(supabase, 'functions', {
      value: {
        invoke: async (_fn: string, options: any) => {
          capturedHistory = options?.body?.history || [];
          if (options?.body?.message === 'Failing query') {
            return { data: null, error: new Error('Simulated network drop') };
          }
          return {
            data: { success: true, reply: `Response to ${options?.body?.message}` },
            error: null,
          };
        },
      },
      configurable: true,
      writable: true,
    });

    // Step 1: Send message that fails
    await useAICoachStore.getState().sendMessage('Failing query');
    assertEqual(useAICoachStore.getState().messages.length, 1, 'Failed message present in store');
    assertEqual(
      useAICoachStore.getState().messages[0].isError,
      true,
      'Failed message marked with isError',
    );

    // Step 2: Send second message that succeeds
    await useAICoachStore.getState().sendMessage('Successful query 1');
    // History sent to server MUST NOT include the failed message!
    assertEqual(
      capturedHistory.length,
      0,
      'Failed query excluded from history of subsequent message',
    );
    assertEqual(
      useAICoachStore.getState().messages.length,
      3,
      'Store has 1 failed + 1 user + 1 assistant',
    );

    // Step 3: Send third message that succeeds
    await useAICoachStore.getState().sendMessage('Successful query 2');
    assertEqual(
      capturedHistory.length,
      2,
      'History contains exactly 1 successful pair (user + assistant)',
    );
    assertEqual(capturedHistory[0].role, 'user', 'History turn 1 is user');
    assertEqual(capturedHistory[0].content, 'Successful query 1', 'History turn 1 content matches');
    assertEqual(capturedHistory[1].role, 'assistant', 'History turn 2 is assistant');
    assertEqual(
      capturedHistory[1].content,
      'Response to Successful query 1',
      'History turn 2 content matches',
    );

    console.log('  ✓ Passed\n');
    passed++;
  }

  // Test 8: stopGeneration halts in-flight generation and resets state cleanly
  {
    console.log(
      '▶ Test 8: stopGeneration cancels request, clears typing, and allows immediate next send',
    );
    useAICoachStore.getState().clearMessages();

    let _wasAborted = false;
    let resolveHangingRequest: any;

    Object.defineProperty(supabase, 'functions', {
      value: {
        invoke: async () => {
          return new Promise((resolve) => {
            resolveHangingRequest = resolve;
          });
        },
      },
      configurable: true,
      writable: true,
    });

    // Start a generation
    const sendPromise = useAICoachStore.getState().sendMessage('Long running task');
    assert(useAICoachStore.getState().isTyping === true, 'isTyping is true during generation');

    // Yield to let execution proceed into the async service
    await new Promise((r) => setTimeout(r, 10));

    // Immediately trigger Stop/Cancel
    useAICoachStore.getState().stopGeneration();

    // Verify typing is immediately false, error is null, and lastFailedPrompt is null
    assert(
      useAICoachStore.getState().isTyping === false,
      'isTyping is false immediately after stopGeneration',
    );
    assertEqual(useAICoachStore.getState().error, null, 'Error is null after stopGeneration');
    assertEqual(
      useAICoachStore.getState().lastFailedPrompt,
      null,
      'lastFailedPrompt is null after stopGeneration',
    );

    // Unblock the hanging promise
    resolveHangingRequest({ data: { success: true, reply: 'Orphaned reply' }, error: null });
    await sendPromise;

    // Verify user can immediately send a new message without waiting or restarting
    Object.defineProperty(supabase, 'functions', {
      value: {
        invoke: async () => ({
          data: { success: true, reply: 'Immediate response after stop.' },
          error: null,
        }),
      },
      configurable: true,
      writable: true,
    });

    const nextSendSuccess = await useAICoachStore
      .getState()
      .sendMessage('New message right after stop');
    assert(nextSendSuccess === true, 'Next message succeeds immediately after stop');
    assertEqual(useAICoachStore.getState().isTyping, false, 'isTyping is false after completion');
    const msgs = useAICoachStore.getState().messages;
    const lastAssistant = msgs[msgs.length - 1];
    assertEqual(
      lastAssistant?.content,
      'Immediate response after stop.',
      'Assistant reply delivered cleanly',
    );

    console.log('  ✓ Passed\n');
    passed++;
  }

  // Test 9: AbortSignal cleanly handled in AICoachService
  {
    console.log('▶ Test 9: AICoachService AbortSignal handling');
    const controller = new AbortController();
    controller.abort(); // Pre-aborted signal

    const res = await AICoachService.sendMessage('Test pre-aborted', [], controller.signal);
    assert(!res.success, 'Pre-aborted request returns false');
    assertEqual(
      res.error,
      'Request was cancelled',
      'Pre-aborted request returns clean cancel error',
    );

    const streamRes = await AICoachService.sendMessageStream(
      'Test pre-aborted stream',
      [],
      {},
      controller.signal,
    );
    assert(!streamRes.success, 'Pre-aborted stream returns false');
    assertEqual(
      streamRes.error,
      'Request was cancelled',
      'Pre-aborted stream returns clean cancel error',
    );

    console.log('  ✓ Passed\n');
    passed++;
  }

  console.log(`🎉 All ${passed} tests in AI Coach test suite PASSED!`);
}

runTests().catch((err) => {
  console.error('\n❌ Test suite failed:', err);
  process.exit(1);
});

export {};
