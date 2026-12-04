import { File as ExpoFile, EncodingType } from 'expo-file-system';
import * as FileSystem from 'expo-file-system/legacy';
import { type Result, type AppError } from '@/lib/errors';
import { supabase } from '@/lib/supabase';

const toAppError = (e: any): AppError => ({
  name: e?.name || 'StorageError',
  message: e?.message || 'Storage Error',
  code: e?.code || 'STORAGE_ERROR',
});

// Fast base64 to ArrayBuffer decoder without JS memory bloating
function decodeBase64ToArrayBuffer(base64: string): ArrayBuffer {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const lookup = new Uint8Array(256);
  for (let i = 0; i < chars.length; i++) {
    lookup[chars.charCodeAt(i)] = i;
  }

  let bufferLength = base64.length * 0.75;
  const len = base64.length;
  if (base64[len - 1] === '=') {
    bufferLength--;
    if (base64[len - 2] === '=') bufferLength--;
  }

  const arrayBuffer = new ArrayBuffer(bufferLength);
  const bytes = new Uint8Array(arrayBuffer);

  let p = 0;
  for (let i = 0; i < len; i += 4) {
    const encoded1 = lookup[base64.charCodeAt(i)] ?? 0;
    const encoded2 = lookup[base64.charCodeAt(i + 1)] ?? 0;
    const encoded3 = lookup[base64.charCodeAt(i + 2)] ?? 0;
    const encoded4 = lookup[base64.charCodeAt(i + 3)] ?? 0;

    bytes[p++] = (encoded1 << 2) | (encoded2 >> 4);
    if (base64[i + 2] !== '=') {
      bytes[p++] = ((encoded2 & 15) << 4) | (encoded3 >> 2);
    }
    if (base64[i + 3] !== '=') {
      bytes[p++] = ((encoded3 & 3) << 6) | (encoded4 & 63);
    }
  }

  return arrayBuffer;
}

async function uriToArrayBuffer(uri: string): Promise<ArrayBuffer> {
  let localUri = uri;
  let isTemp = false;

  // On Android, content:// URIs cannot be read directly by raw binary handlers; copy to cache file:// first
  if (uri.startsWith('content://')) {
    const tempFile = `${FileSystem.cacheDirectory ?? ''}upload_${Date.now()}_${Math.random().toString(36).substring(7)}.tmp`;
    await FileSystem.copyAsync({ from: uri, to: tempFile });
    localUri = tempFile;
    isTemp = true;
  }

  try {
    // 1. Try modern Expo File API
    try {
      const file = new ExpoFile(localUri);
      return await file.arrayBuffer();
    } catch {
      // 2. Try native fetch -> arrayBuffer
      try {
        const response = await fetch(localUri);
        return await response.arrayBuffer();
      } catch {
        // 3. Fallback: decode base64 on compressed file
        const base64 = await FileSystem.readAsStringAsync(localUri, {
          encoding: EncodingType.Base64,
        });
        return decodeBase64ToArrayBuffer(base64);
      }
    }
  } finally {
    if (isTemp) {
      FileSystem.deleteAsync(localUri, { idempotent: true }).catch(() => {});
    }
  }
}

export class StorageRepository {
  async uploadFeedImage(userId: string, uri: string): Promise<Result<string>> {
    try {
      const ext = uri.substring(uri.lastIndexOf('.') + 1).toLowerCase();
      const cleanExt = ext === 'jpeg' ? 'jpg' : ext || 'jpg';
      const fileName = `${userId}/${Date.now()}.${cleanExt}`;
      const contentType =
        cleanExt === 'png' ? 'image/png' : cleanExt === 'webp' ? 'image/webp' : 'image/jpeg';

      const arrayBuffer = await uriToArrayBuffer(uri);

      const { error } = await supabase.storage.from('feed_images').upload(fileName, arrayBuffer, {
        contentType,
        upsert: false,
      });

      if (error) return { success: false, error: toAppError(error) };

      const { data: publicData } = supabase.storage.from('feed_images').getPublicUrl(fileName);
      return { success: true, data: publicData.publicUrl };
    } catch (e: any) {
      return { success: false, error: toAppError(e) };
    }
  }

  async deleteFeedImage(imageUrl: string): Promise<Result<void>> {
    try {
      const path = imageUrl.split('feed_images/')[1];
      if (!path) return { success: false, error: toAppError(new Error('Invalid image URL')) };

      const { error } = await supabase.storage.from('feed_images').remove([path]);
      if (error) return { success: false, error: toAppError(error) };

      return { success: true, data: undefined };
    } catch (e: any) {
      return { success: false, error: toAppError(e) };
    }
  }

  async uploadAvatar(
    userId: string,
    uri: string,
    oldAvatarUrl?: string | null,
  ): Promise<Result<string>> {
    try {
      // 1. Non-blocking background cleanup of old avatar file if present
      if (oldAvatarUrl && oldAvatarUrl.includes('/avatars/')) {
        try {
          const parts = oldAvatarUrl.split('?');
          const cleanUrl = parts[0];
          if (cleanUrl) {
            const pathParts = cleanUrl.split('/avatars/');
            const oldPath = pathParts[1];
            if (oldPath) {
              supabase.storage
                .from('avatars')
                .remove([decodeURIComponent(oldPath)])
                .catch(() => {});
            }
          }
        } catch {
          // Non-critical background cleanup failure
        }
      }

      // 2. Parse file extension and MIME type
      let ext = uri.substring(uri.lastIndexOf('.') + 1).toLowerCase();
      if (!ext || ext.length > 4 || ext.includes('/') || ext.includes('?')) {
        ext = 'jpg';
      }
      const cleanExt = ext === 'jpeg' ? 'jpg' : ext;
      const fileName = `${userId}/avatar_${Date.now()}.${cleanExt}`;
      const contentType =
        cleanExt === 'png' ? 'image/png' : cleanExt === 'webp' ? 'image/webp' : 'image/jpeg';

      // 3. Read image as standard ArrayBuffer
      const arrayBuffer = await uriToArrayBuffer(uri);

      // 4. Upload to Supabase Storage using raw binary ArrayBuffer
      const { error } = await supabase.storage.from('avatars').upload(fileName, arrayBuffer, {
        contentType,
        upsert: true,
      });

      if (error) return { success: false, error: toAppError(error) };

      const { data: publicData } = supabase.storage.from('avatars').getPublicUrl(fileName);
      const finalUrl = `${publicData.publicUrl}?t=${Date.now()}`;
      return { success: true, data: finalUrl };
    } catch (e: any) {
      return { success: false, error: toAppError(e) };
    }
  }

  async deleteAvatar(avatarUrl: string): Promise<Result<void>> {
    try {
      const parts = avatarUrl.split('?');
      const cleanUrl = parts[0];
      if (!cleanUrl) return { success: false, error: toAppError(new Error('Invalid avatar URL')) };

      const pathParts = cleanUrl.split('/avatars/');
      const path = pathParts[1];
      if (!path) return { success: false, error: toAppError(new Error('Invalid avatar URL')) };

      const { error } = await supabase.storage.from('avatars').remove([decodeURIComponent(path)]);
      if (error) return { success: false, error: toAppError(error) };

      return { success: true, data: undefined };
    } catch (e: any) {
      return { success: false, error: toAppError(e) };
    }
  }
}
