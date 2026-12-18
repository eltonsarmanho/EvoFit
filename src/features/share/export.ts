import { Asset, requestPermissionsAsync } from 'expo-media-library';
import { isAvailableAsync, shareAsync } from 'expo-sharing';
import type { ComponentRef, RefObject } from 'react';
import { PixelRatio, Platform, type View } from 'react-native';
import { captureRef, releaseCapture } from 'react-native-view-shot';

import { CANVAS_HEIGHT, CANVAS_WIDTH, type ShareFormat } from '@/features/share/domain/share-data';

/** The native view the picture is taken from. */
export type ArtView = ComponentRef<typeof View>;

/** Pixels of the exported picture: 1080 × 1920 or 1080 × 1080. */
const EXPORT_WIDTH = 1080;

/** `unavailable` is a device that cannot share, `denied` a gallery the student did not open. */
export type ExportResult = 'done' | 'failed' | 'denied' | 'unavailable';

/** Width in points of the copy that is captured: at the density of this screen it has 1080 pixels. */
export function exportWidth(): number {
  return EXPORT_WIDTH / PixelRatio.get();
}

// The pictures left in the cache of the app. With a photo, each one has the student in it.
const captured = new Set<string>();

function release(uri: string): void {
  captured.delete(uri);
  releaseCapture(uri);
}

/** Removes every picture still in the cache (SHARE-39). */
export function releaseArt(): void {
  for (const uri of captured) release(uri);
}

async function capture(view: RefObject<ArtView | null>, format: ShareFormat): Promise<string> {
  // Android takes the size in pixels, iOS takes points and multiplies them by the screen density.
  const density = Platform.OS === 'ios' ? PixelRatio.get() : 1;
  const uri = await captureRef(view, {
    format: 'png',
    quality: 1,
    result: 'tmpfile',
    // iOS: draws the layers, so a copy that is covered or larger than the screen still comes out whole.
    useRenderInContext: true,
    width: EXPORT_WIDTH / density,
    height: (EXPORT_WIDTH * CANVAS_HEIGHT[format]) / CANVAS_WIDTH / density,
  });
  captured.add(uri);
  return uri;
}

/**
 * Opens the share sheet of the device. It does not tell whether the student sent it or gave up. `left` says the
 * screen was closed while the picture was being made: then the picture goes and no sheet opens (SHARE-39).
 */
export async function shareArt(
  view: RefObject<ArtView | null>,
  format: ShareFormat,
  left: () => boolean = () => false,
): Promise<ExportResult> {
  try {
    if (!(await isAvailableAsync())) return 'unavailable';
    const uri = await capture(view, format);
    if (left()) {
      release(uri);
      return 'done';
    }
    await shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: 'Compartilhar treino' });
    return 'done';
  } catch {
    return 'failed';
  }
}

/** Saves the picture in the gallery, asking only to add photos. */
export async function saveArt(view: RefObject<ArtView | null>, format: ShareFormat): Promise<ExportResult> {
  try {
    const permission = await requestPermissionsAsync(true);
    if (!permission.granted) return 'denied';
    const uri = await capture(view, format);
    await Asset.create(uri);
    // The gallery has its own copy. A shared one stays: the other app may still be reading it.
    release(uri);
    return 'done';
  } catch {
    return 'failed';
  }
}
