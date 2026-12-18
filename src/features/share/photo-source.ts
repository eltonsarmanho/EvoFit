import { File, Paths } from 'expo-file-system';
import { launchCameraAsync, launchImageLibraryAsync, requestCameraPermissionsAsync, type ImagePickerOptions } from 'expo-image-picker';

import type { Photo } from '@/features/share/domain/photo';

export type PhotoSource = 'camera' | 'gallery';

export type PickResult = { kind: 'photo'; photo: Photo } | { kind: 'canceled' | 'denied' | 'failed' };

// The location and the other data of the file are not read.
const OPTIONS: ImagePickerOptions = { mediaTypes: ['images'], quality: 0.9, exif: false };

/** The system camera or photo picker. Only the camera asks for a permission (SHARE-37). */
export async function pickPhoto(source: PhotoSource): Promise<PickResult> {
  try {
    if (source === 'camera' && !(await requestCameraPermissionsAsync()).granted) return { kind: 'denied' };
    const result = await (source === 'camera' ? launchCameraAsync : launchImageLibraryAsync)(OPTIONS);
    if (result.canceled) return { kind: 'canceled' };
    const { uri, width, height } = result.assets[0];
    return uri && width > 0 && height > 0 ? { kind: 'photo', photo: { uri, width, height } } : { kind: 'failed' };
  } catch {
    return { kind: 'failed' };
  }
}

/** Removes the copy the picker left in the cache of the app, and never a file outside it (SHARE-39). */
export function discardPhoto(uri: string): void {
  try {
    if (uri.startsWith(Paths.cache.uri)) new File(uri).delete();
  } catch {
    // The system empties the cache by itself: a copy that stays is not worth an error on the screen.
  }
}
