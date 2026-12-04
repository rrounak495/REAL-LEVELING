/**
 * src/constants/welcomeHeroAsset.ts
 *
 * Bundled static asset for welcome screen hero image.
 * Replaces the 198KB inline base64 string with a standard bundled image asset
 * to eliminate memory spikes and heap bloat on cold boot.
 */
import type { ImageSourcePropType } from 'react-native';

export const WELCOME_HERO_IMAGE: ImageSourcePropType = require('../../assets/images/welcome-hero.webp');
