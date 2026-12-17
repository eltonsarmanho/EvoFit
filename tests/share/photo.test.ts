import { launchCameraAsync, launchImageLibraryAsync, requestCameraPermissionsAsync } from 'expo-image-picker';

import { coverPhoto, FRAMING, panPhoto, photoBox, zoomPhoto, type Framing, type Photo } from '@/features/share/domain/photo';
import { discardPhoto, pickPhoto } from '@/features/share/photo-source';

const { deletedFiles } = jest.requireMock('expo-file-system') as { deletedFiles: jest.Mock };
const portrait: Photo = { uri: 'file:///cache/p.jpg', width: 1000, height: 2000 };
const landscape: Photo = { uri: 'file:///cache/l.jpg', width: 4000, height: 3000 };
const asset = { canceled: false, assets: [{ uri: portrait.uri, width: 1000, height: 2000 }] };

beforeEach(() => jest.clearAllMocks());

describe('framing', () => {
  const box = photoBox('footer', 'story');

  it('SHARE-31: covers the box without a gap, at any framing', () => {
    for (const photo of [portrait, landscape]) {
      for (const framing of [FRAMING, { zoom: 1, x: 0, y: 1 }, { zoom: 3, x: 1, y: 0 }]) {
        for (const area of [box, photoBox('frame', 'story'), photoBox('frame', 'feed'), photoBox('cover', 'feed')]) {
          const at = coverPhoto(photo, area, framing);
          expect(at.left).toBeLessThanOrEqual(0);
          expect(at.top).toBeLessThanOrEqual(0);
          expect(at.left + at.width).toBeGreaterThanOrEqual(area.width - 0.001);
          expect(at.top + at.height).toBeGreaterThanOrEqual(area.height - 0.001);
        }
      }
    }
  });

  it('keeps the proportion of the photo, centred until it is moved', () => {
    const at = coverPhoto(landscape, box, FRAMING);

    expect(at.width / at.height).toBeCloseTo(4000 / 3000);
    expect(at.height).toBeCloseTo(640);
    expect(at.left).toBeCloseTo(-(at.width - 360) / 2);
  });

  it('SHARE-31: moves with the finger and stops at the edge', () => {
    const before = coverPhoto(landscape, box, FRAMING);
    const moved = panPhoto(landscape, box, FRAMING, 50, 0);

    expect(coverPhoto(landscape, box, moved).left - before.left).toBeCloseTo(50);
    expect(panPhoto(landscape, box, FRAMING, 10_000, 0).x).toBe(0);
    expect(panPhoto(landscape, box, FRAMING, -10_000, 0).x).toBe(1);
    // Nothing is spare up and down, so it does not move there.
    expect(panPhoto(landscape, box, FRAMING, 0, 80).y).toBe(0.5);
  });

  it('SHARE-31: zooms from 1 to 3 times', () => {
    const zoom = (value: number): Framing => zoomPhoto(FRAMING, value);

    expect([0.2, 1, 2, 3, 9].map((value) => zoom(value).zoom)).toEqual([1, 1, 2, 3, 3]);
  });
});

describe('picking', () => {
  it('takes a photo with the camera after the permission, without the data of the file', async () => {
    jest.mocked(launchCameraAsync).mockResolvedValueOnce(asset as never);

    expect(await pickPhoto('camera')).toEqual({ kind: 'photo', photo: portrait });
    expect(requestCameraPermissionsAsync).toHaveBeenCalledTimes(1);
    expect(launchCameraAsync).toHaveBeenCalledWith(expect.objectContaining({ mediaTypes: ['images'], exif: false }));
    expect(launchImageLibraryAsync).not.toHaveBeenCalled();
  });

  it('asks no permission for the gallery', async () => {
    jest.mocked(launchImageLibraryAsync).mockResolvedValueOnce(asset as never);

    expect(await pickPhoto('gallery')).toEqual({ kind: 'photo', photo: portrait });
    expect(requestCameraPermissionsAsync).not.toHaveBeenCalled();
    expect(launchCameraAsync).not.toHaveBeenCalled();
  });

  it('SHARE-37: does not open a denied camera', async () => {
    jest.mocked(requestCameraPermissionsAsync).mockResolvedValueOnce({ granted: false } as never);

    expect(await pickPhoto('camera')).toEqual({ kind: 'denied' });
    expect(launchCameraAsync).not.toHaveBeenCalled();
  });

  it('SHARE-38: tells giving up from failing', async () => {
    expect(await pickPhoto('gallery')).toEqual({ kind: 'canceled' });

    jest.mocked(launchImageLibraryAsync).mockRejectedValueOnce(new Error('x'));
    expect(await pickPhoto('gallery')).toEqual({ kind: 'failed' });

    jest.mocked(launchImageLibraryAsync).mockResolvedValueOnce({ canceled: false, assets: [{ uri: 'file:///cache/a', width: 0, height: 0 }] } as never);
    expect(await pickPhoto('gallery')).toEqual({ kind: 'failed' });
  });

  it('SHARE-39: removes the cached copy and nothing outside the cache', () => {
    discardPhoto('file:///cache/ImagePicker/a.jpg');
    discardPhoto('file:///storage/DCIM/original.jpg');
    discardPhoto('content://media/1');

    expect(deletedFiles.mock.calls).toEqual([['file:///cache/ImagePicker/a.jpg']]);
  });
});
