/**
 * src/types/lucide-react-native.d.ts
 *
 * Module augmentation to include `color` and `fill` props in lucide-react-native
 * icon components. These props are valid at runtime (they map to SVG stroke/fill)
 * but the published TypeScript types for lucide-react-native do not expose them
 * explicitly via LucideProps, causing TS2322 errors when passing them inline.
 *
 * This augmentation satisfies strict mode without casting every usage site.
 */

import type { StyleProp, ViewStyle } from 'react-native';

declare module 'lucide-react-native' {
  // eslint-disable-next-line unused-imports/no-unused-vars
  interface LucideProps {
    /** SVG stroke color for the icon. */
    color?: string;
    /** SVG fill color for the icon. */
    fill?: string;
    /** Style prop accepted by React Native SVG components. */
    style?: StyleProp<ViewStyle>;
  }
}
