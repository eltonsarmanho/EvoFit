/* global jest */
// The native modules of the sharing (jest setupFile): the picture, the share sheet, the gallery, the camera and the
// cached copy of the photo.
jest.mock('react-native-view-shot', () => ({ captureRef: jest.fn(async () => 'file:///cache/art.png'), releaseCapture: jest.fn() }));
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(async () => true), shareAsync: jest.fn(async () => undefined) }));
jest.mock('expo-media-library', () => ({
  requestPermissionsAsync: jest.fn(async () => ({ granted: true })),
  Asset: { create: jest.fn(async () => ({ id: '1' })) },
}));
jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn(async () => ({ granted: true })),
  launchCameraAsync: jest.fn(async () => ({ canceled: true, assets: null })),
  launchImageLibraryAsync: jest.fn(async () => ({ canceled: true, assets: null })),
}));
jest.mock('expo-file-system', () => {
  const deleted = jest.fn();
  class File {
    constructor(uri) {
      this.uri = uri;
    }
    delete() {
      deleted(this.uri);
    }
  }
  return { File, Paths: { cache: { uri: 'file:///cache/' } }, deletedFiles: deleted };
});
jest.mock('expo-intent-launcher', () => ({ startActivityAsync: jest.fn(async () => ({ resultCode: 0 })) }));
