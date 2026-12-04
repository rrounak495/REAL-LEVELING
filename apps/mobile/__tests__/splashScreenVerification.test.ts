/* eslint-disable @typescript-eslint/no-require-imports */
export {};
const fs = require('fs');
const path = require('path');

declare const __dirname: string;

function assertTrue(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(`Splash verification failed: ${message}`);
  }
}

const mobileRoot = path.resolve(__dirname, '..');
const splashSrc = fs.readFileSync(
  path.join(mobileRoot, 'src/components/splash/AnimatedSplash.tsx'),
  'utf8',
);
const sequenceSrc = fs.readFileSync(
  path.join(mobileRoot, 'src/components/splash/SplashSequence.tsx'),
  'utf8',
);

// 1. Asset references & asset preservation
assertTrue(
  splashSrc.includes("assets/splash/splash-screen-clean.png'"),
  'AnimatedSplash must display splash-screen-clean.png',
);
assertTrue(
  !splashSrc.includes("require('../../../assets/splash/splash-screen.png')") &&
    !splashSrc.includes('/bands/band-'),
  'AnimatedSplash must not require splash-screen.png or legacy bands',
);
for (const relAsset of [
  'assets/splash/splash-screen-clean.png',
  'assets/splash/splash-screen.png',
  'assets/splash/bands/band-1.webp',
  'assets/splash/bands/band-2.webp',
  'assets/splash/bands/band-3.webp',
  'assets/splash/bands/band-4.webp',
  'assets/splash/bands/band-5.webp',
]) {
  assertTrue(
    fs.existsSync(path.join(mobileRoot, relAsset)),
    `Asset must remain intact: ${relAsset}`,
  );
}

// 2. Old crown overlays removed & new 941x1672 contain geometry + navy fill
assertTrue(
  !splashSrc.includes('crownPulse') &&
    !splashSrc.includes('cardPulse') &&
    !splashSrc.includes('RadialGradient'),
  'Legacy crown/card overlays must be removed',
);
assertTrue(
  splashSrc.includes('ARTWORK_WIDTH = 941') &&
    splashSrc.includes('ARTWORK_HEIGHT = 1672') &&
    splashSrc.includes('Math.min(width / ARTWORK_WIDTH, height / ARTWORK_HEIGHT)') &&
    splashSrc.includes('#00031b') &&
    splashSrc.includes('#000019'),
  'AnimatedSplash must contain 941x1672 artwork with dark navy gradient fill',
);

// 3. Relative progress bar (left 19.3%, top 76%, width 61%, height 2.3%) + 80% synced percentage label
assertTrue(
  splashSrc.includes('imgWidth * 0.193') &&
    splashSrc.includes('imgHeight * 0.76') &&
    splashSrc.includes('imgWidth * 0.61') &&
    splashSrc.includes('imgHeight * 0.023') &&
    splashSrc.includes('imgHeight * 0.8'),
  'Progress bar and loading text must position relative to displayed image bounds',
);
assertTrue(
  splashSrc.includes('useAnimatedReaction') &&
    splashSrc.includes('Loading... {displayPercent}%') &&
    splashSrc.includes('leadingWhiteTip'),
  'Loading label must sync 1..100 with glowing blue->magenta->white progress bar',
);

// 4. Timing (5s minimum, 99% hold, 15s hard timeout), zero flash hide, cold-start + back guard
assertTrue(
  splashSrc.includes('MINIMUM_DISPLAY_MS = 5000') &&
    splashSrc.includes('HARD_TIMEOUT_MS = 15000') &&
    splashSrc.includes('0.99') &&
    splashSrc.includes('SplashScreen.hideAsync()') &&
    splashSrc.includes('onLoad={triggerEntrance}'),
  'Timing, 99% hold, 15s cap, and native splash hide on image load must be configured',
);
assertTrue(
  sequenceSrc.includes('hasCompletedColdStartSplash') &&
    sequenceSrc.includes('BackHandler.addEventListener'),
  'SplashSequence must enforce cold-start only behavior and consume Android back presses',
);

console.log('✅ All Animated Splash design, timing, asset & guard checks passed.');
