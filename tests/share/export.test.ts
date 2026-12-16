import { Asset, requestPermissionsAsync } from 'expo-media-library';
import { isAvailableAsync, shareAsync } from 'expo-sharing';
import { PixelRatio, Platform } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import { exportWidth, saveArt, shareArt } from '@/features/share/export';

const view = { current: null };
const capture = captureRef as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(PixelRatio, 'get').mockReturnValue(3);
});
afterEach(() => jest.restoreAllMocks());

describe('SHARE-05: the picture', () => {
  it.each([
    ['ios', 'story', 360, 640],
    ['ios', 'feed', 360, 360],
    ['android', 'story', 1080, 1920],
    ['android', 'feed', 1080, 1080],
  ] as const)('on %s asks a %s of 1080 pixels wide', async (os, format, width, height) => {
    jest.replaceProperty(Platform, 'OS', os);

    await shareArt(view, format);

    expect(capture).toHaveBeenCalledWith(view, {
      format: 'png',
      quality: 1,
      result: 'tmpfile',
      useRenderInContext: true,
      width,
      height,
    });
  });

  it('draws the hidden copy at 1080 pixels of this screen', () => {
    expect(exportWidth()).toBe(360);
  });

  it('opens the share sheet with the PNG', async () => {
    await expect(shareArt(view, 'story')).resolves.toBe('done');

    expect(shareAsync).toHaveBeenCalledWith('file:///cache/art.png', {
      mimeType: 'image/png',
      UTI: 'public.png',
      dialogTitle: 'Compartilhar treino',
    });
  });
});

describe('SHARE-07: failures', () => {
  it('tells when the device cannot share, without generating', async () => {
    (isAvailableAsync as jest.Mock).mockResolvedValueOnce(false);

    await expect(shareArt(view, 'story')).resolves.toBe('unavailable');
    expect(capture).not.toHaveBeenCalled();
  });

  it('turns a failed capture or share into a result, never a throw', async () => {
    capture.mockRejectedValueOnce(new Error('no view'));
    await expect(shareArt(view, 'story')).resolves.toBe('failed');

    (shareAsync as jest.Mock).mockRejectedValueOnce(new Error('busy'));
    await expect(shareArt(view, 'story')).resolves.toBe('failed');

    (Asset.create as jest.Mock).mockRejectedValueOnce(new Error('full'));
    await expect(saveArt(view, 'feed')).resolves.toBe('failed');
  });
});

describe('the gallery', () => {
  it('SHARE-16: asks only to add and saves the PNG', async () => {
    await expect(saveArt(view, 'feed')).resolves.toBe('done');

    expect(requestPermissionsAsync).toHaveBeenCalledWith(true);
    expect(Asset.create).toHaveBeenCalledWith('file:///cache/art.png');
  });

  it('SHARE-17: saves nothing when the access is denied', async () => {
    (requestPermissionsAsync as jest.Mock).mockResolvedValueOnce({ granted: false });

    await expect(saveArt(view, 'story')).resolves.toBe('denied');
    expect(capture).not.toHaveBeenCalled();
    expect(Asset.create).not.toHaveBeenCalled();
  });
});
