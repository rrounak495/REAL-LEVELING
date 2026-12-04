import React, { memo } from 'react';
import { View, Pressable, Image } from 'react-native';

interface HeaderAvatarProps {
  imageUri?: string | null | undefined;
  imageSource?: any;
  onPress?: (() => void) | undefined;
}

export const HeaderAvatar = memo(function HeaderAvatar({
  imageUri,
  imageSource,
  onPress,
}: HeaderAvatarProps) {
  const source = imageUri ? { uri: imageUri } : imageSource;

  return (
    <Pressable
      accessibilityLabel="View profile"
      accessibilityRole="button"
      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
      style={{
        width: 38,
        height: 38,
        borderRadius: 19,
        borderWidth: 1.5,
        borderColor: '#9333EA',
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#141428',
      }}
      onPress={onPress}
    >
      {source ? (
        <Image
          accessibilityElementsHidden
          importantForAccessibility="no"
          resizeMode="cover"
          source={source}
          style={{ width: '100%', height: '100%', borderRadius: 19 }}
        />
      ) : (
        <View
          style={{
            width: '100%',
            height: '100%',
            borderRadius: 19,
            backgroundColor: '#141428',
          }}
        />
      )}
    </Pressable>
  );
});
