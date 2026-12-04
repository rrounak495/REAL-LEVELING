import React from 'react';
import { View, StyleSheet, Image, type ViewStyle } from 'react-native';
import { useAvatarStore } from '@/store/avatar.store';
import { colors } from '@theme';

interface AvatarPreviewProps {
  style?: ViewStyle;
}

export function AvatarPreview({ style }: AvatarPreviewProps) {
  const { getAvatarImage } = useAvatarStore();
  const baseImage = getAvatarImage();

  return (
    <View style={[styles.container, style]}>
      {/* Base Avatar Model Layer - V1 Evolution Only */}
      <Image source={baseImage} style={styles.avatarImage} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.bg.surface,
    overflow: 'hidden',
    position: 'relative',
    borderRadius: 16,
  },
  avatarImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'contain',
  },
});
