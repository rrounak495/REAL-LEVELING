import React from 'react';
import { View, StyleSheet, type ViewStyle } from 'react-native';

interface FallbackGradientProps {
  direction: 'vertical' | 'horizontal-left' | 'horizontal-right' | 'top';
  style?: ViewStyle;
}

export function FallbackGradient({ direction, style }: FallbackGradientProps) {
  const steps = 15;
  const baseOpacity = 0.15;

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>
      {[...Array(steps)].map((_, i) => {
        let positionStyle: ViewStyle = {};

        if (direction === 'vertical') {
          // Dark at bottom, transparent at top
          positionStyle = {
            bottom: 0,
            left: 0,
            right: 0,
            height: `${((i + 1) / steps) * 100}%`,
          };
        } else if (direction === 'horizontal-left') {
          // Dark at left edge
          positionStyle = {
            top: 0,
            bottom: 0,
            left: 0,
            width: `${((steps - i) / steps) * 20}%`, // only covers left 20%
          };
        } else if (direction === 'horizontal-right') {
          // Dark at right edge
          positionStyle = {
            top: 0,
            bottom: 0,
            right: 0,
            width: `${((steps - i) / steps) * 20}%`, // only covers right 20%
          };
        } else if (direction === 'top') {
          // Dark at top edge
          positionStyle = {
            top: 0,
            left: 0,
            right: 0,
            height: `${((steps - i) / steps) * 20}%`, // only covers top 20%
          };
        }

        return (
          <View
            key={`${direction}-${i}`}
            style={[
              {
                position: 'absolute',
                backgroundColor: '#050505',
                opacity: baseOpacity,
              },
              positionStyle,
            ]}
          />
        );
      })}
    </View>
  );
}
