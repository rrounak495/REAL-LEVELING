/**
 * coachInputAndNotifications.test.ts
 *
 * Verifies:
 * 1. Coach input capsule in feed.tsx & coach-chat.tsx supports Light/Dark contrast,
 *    loading/disabled states, multiline wrapping, horizontal spacing, and touch target.
 * 2. All Android notification entry points use the official monochrome white small icon,
 *    official large icon, and deep brand navy accent (#0C2346) with zero pink/purple.
 */

/* eslint-disable @typescript-eslint/no-require-imports */
export {};
const fs = require('fs');
const path = require('path');

declare const __dirname: string;

// Mock react-native and expo-notifications before importing notificationConfig
// eslint-disable-next-line @typescript-eslint/no-require-imports
const Module = require('module');
const origRequire = Module.prototype.require;
const channelCalls: Array<{ id: string; config: Record<string, any> }> = [];

Module.prototype.require = function (id: string) {
  if (id === 'react-native') {
    return {
      Platform: { OS: 'android', select: (objs: any) => objs.android ?? objs.default },
    };
  }
  if (id === 'expo-notifications') {
    return {
      AndroidImportance: { MAX: 5 },
      AndroidNotificationVisibility: { PUBLIC: 1 },
      setNotificationHandler: () => {},
      setNotificationChannelAsync: async (id: string, config: Record<string, any>) => {
        channelCalls.push({ id, config });
      },
    };
  }
  return origRequire.apply(this, arguments as any);
};

function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(`[TEST FAILURE] ${message}`);
  }
}

async function runTests() {
  let passed = 0;
  const mobileRoot = path.resolve(__dirname, '..');

  // Test 1: notificationConfig.ts defaults and runtime output
  {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const notifCfg = require('../src/services/notificationConfig');
    assert(
      notifCfg.DEFAULT_NOTIFICATION_COLOR === '#2563EB',
      `Expected DEFAULT_NOTIFICATION_COLOR=#2563EB, got ${notifCfg.DEFAULT_NOTIFICATION_COLOR}`,
    );
    const content = notifCfg.buildNotificationContent('Gym', 'Time for: Gym', { taskId: '1' });
    assert(content.color === '#2563EB', 'Notification content color should be #2563EB');
    assert(content.title === 'Gym', 'Notification title mismatch');
    await notifCfg.ensureNotificationChannel();
    assert(channelCalls.length === 1, 'ensureNotificationChannel should configure Android channel');
    assert(
      channelCalls[0]?.config.lightColor === '#2563EB',
      'Notification channel lightColor should be #2563EB',
    );
    console.log('✓ Test 1 passed: notificationConfig.ts uses #2563EB across channel & content');
    passed++;
  }

  // Test 2: AndroidManifest.xml, colors.xml, TaskAlarmReceiver.kt, app.json consistency
  {
    const appJson = JSON.parse(fs.readFileSync(path.join(mobileRoot, 'app.json'), 'utf8'));
    assert(
      appJson.expo.notification.icon === './assets/notification-icon.png',
      'app.json notification icon mismatch',
    );
    assert(
      appJson.expo.notification.color === '#2563EB',
      'app.json notification color should be #2563EB',
    );
    const notifPlugin = appJson.expo.plugins.find(
      (p: any) => Array.isArray(p) && p[0] === 'expo-notifications',
    );
    assert(Boolean(notifPlugin), 'expo-notifications plugin missing in app.json');
    assert(notifPlugin[1].color === '#2563EB', 'expo-notifications plugin color should be #2563EB');

    const colorsXml = fs.readFileSync(
      path.join(mobileRoot, 'android/app/src/main/res/values/colors.xml'),
      'utf8',
    );
    assert(
      colorsXml.includes('<color name="notification_icon_color">#2563EB</color>'),
      'colors.xml notification_icon_color must be #2563EB',
    );
    assert(!colorsXml.toUpperCase().includes('8B3CF7'), 'colors.xml still contains #8B3CF7');

    const manifest = fs.readFileSync(
      path.join(mobileRoot, 'android/app/src/main/AndroidManifest.xml'),
      'utf8',
    );
    assert(
      manifest.includes(
        'expo.modules.notifications.default_notification_icon" android:resource="@drawable/notification_icon"',
      ),
      'AndroidManifest missing Expo small notification icon metadata',
    );
    assert(
      manifest.includes(
        'expo.modules.notifications.large_notification_icon" android:resource="@drawable/notification_large_icon"',
      ),
      'AndroidManifest missing Expo large notification icon metadata',
    );
    assert(
      manifest.includes(
        'com.google.firebase.messaging.default_notification_icon" android:resource="@drawable/notification_icon"',
      ),
      'AndroidManifest missing FCM small notification icon metadata',
    );

    const receiverKt = fs.readFileSync(
      path.join(mobileRoot, 'android/app/src/main/java/com/realleveling/app/TaskAlarmReceiver.kt'),
      'utf8',
    );
    assert(
      receiverKt.includes('.setSmallIcon(R.drawable.notification_icon)'),
      'TaskAlarmReceiver must set small icon to R.drawable.notification_icon',
    );
    assert(
      receiverKt.includes('R.drawable.notification_large_icon') &&
        receiverKt.includes('.setLargeIcon('),
      'TaskAlarmReceiver must set large icon to R.drawable.notification_large_icon',
    );
    assert(
      receiverKt.includes('R.color.notification_icon_color') &&
        !receiverKt.toUpperCase().includes('8B3CF7'),
      'TaskAlarmReceiver must use R.color.notification_icon_color and contain zero #8B3CF7',
    );
    console.log(
      '✓ Test 2 passed: app.json, colors.xml, AndroidManifest.xml & TaskAlarmReceiver.kt consistent',
    );
    passed++;
  }

  // Test 3: All small & large Android density notification drawables exist
  {
    const requiredFiles = [
      'assets/notification-icon.png',
      'assets/notification-icon-96.png',
      'assets/notification-large-icon.png',
      'android/app/src/main/res/drawable/notification_icon.png',
      'android/app/src/main/res/drawable-mdpi/notification_icon.png',
      'android/app/src/main/res/drawable-hdpi/notification_icon.png',
      'android/app/src/main/res/drawable-xhdpi/notification_icon.png',
      'android/app/src/main/res/drawable-xxhdpi/notification_icon.png',
      'android/app/src/main/res/drawable-xxxhdpi/notification_icon.png',
      'android/app/src/main/res/drawable/notification_large_icon.png',
      'android/app/src/main/res/drawable-mdpi/notification_large_icon.png',
      'android/app/src/main/res/drawable-hdpi/notification_large_icon.png',
      'android/app/src/main/res/drawable-xhdpi/notification_large_icon.png',
      'android/app/src/main/res/drawable-xxhdpi/notification_large_icon.png',
      'android/app/src/main/res/drawable-xxxhdpi/notification_large_icon.png',
    ];
    for (const rel of requiredFiles) {
      const full = path.join(mobileRoot, rel);
      assert(fs.existsSync(full), `Missing asset: ${rel}`);
      assert(fs.statSync(full).size > 200, `Asset looks empty: ${rel}`);
    }
    console.log(`✓ Test 3 passed: All ${requiredFiles.length} notification icon drawables exist`);
    passed++;
  }

  // Test 4: Coach feed.tsx and coach-chat.tsx input capsule light/dark, alignment & NativeWind Pressable fix
  {
    const feedTsx = fs.readFileSync(path.join(mobileRoot, 'app/(app)/(tabs)/feed.tsx'), 'utf8');
    assert(
      feedTsx.includes('isSending = isTyping || isStreaming || isSubmitting'),
      'Missing loading guard',
    );
    assert(feedTsx.includes('ActivityIndicator'), 'Missing sending ActivityIndicator');
    assert(
      feedTsx.includes('sendButtonHitTarget') && feedTsx.includes('sendErrorBanner'),
      'feed.tsx must use static Pressable hit-target + child View circle (no function style) and sendErrorBanner',
    );
    assert(
      feedTsx.includes('multiline={true}') && feedTsx.includes('submitBehavior="submit"'),
      'feed.tsx TextInput must support multiline with submitBehavior=submit',
    );
    assert(
      feedTsx.includes('sendButtonActiveLight') &&
        feedTsx.includes('sendButtonDisabledLight') &&
        feedTsx.includes('#64748B'),
      'feed.tsx must define high-contrast Light Mode enabled & disabled send button styling',
    );
    assert(
      feedTsx.includes('minHeight: 52') &&
        feedTsx.includes('paddingRight: 8') &&
        feedTsx.includes('marginRight: 10'),
      'feed.tsx input capsule must use minHeight: 52 with proper right padding and input margin',
    );

    const chatTsx = fs.readFileSync(path.join(mobileRoot, 'app/(app)/coach-chat.tsx'), 'utf8');
    assert(
      chatTsx.includes('sendButtonHitTarget'),
      'coach-chat.tsx must use static Pressable hit-target + child View circle',
    );
    assert(
      chatTsx.includes('multiline={true}') && chatTsx.includes('submitBehavior="submit"'),
      'coach-chat.tsx TextInput must support multiline with submitBehavior=submit',
    );
    assert(
      chatTsx.includes('minHeight: 52') &&
        chatTsx.includes('paddingRight: 8') &&
        chatTsx.includes('marginRight: 10'),
      'coach-chat.tsx input capsule must use minHeight: 52 with proper right padding and input margin',
    );

    const aiCoachFn = fs.readFileSync(
      path.resolve(mobileRoot, '../../supabase/functions/ai-coach/index.ts'),
      'utf8',
    );
    assert(
      !aiCoachFn.includes("req.headers.get('x-supabase-url')"),
      'ai-coach edge function must NOT trust caller-supplied x-supabase-url header',
    );

    const authStore = fs.readFileSync(path.join(mobileRoot, 'src/store/auth.store.ts'), 'utf8');
    assert(
      !authStore.includes('session: state.session'),
      'auth.store must NOT persist raw session JWTs into unencrypted AsyncStorage',
    );

    console.log('✓ Test 4 passed: Coach input fix, auth hardening & edge security verified');
    passed++;
  }

  console.log(`\nALL ${passed}/4 COACH & NOTIFICATION TESTS PASSED`);
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
