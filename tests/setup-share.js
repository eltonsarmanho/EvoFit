/* global jest */
// The three native modules of the sharing (jest setupFile): the picture, the share sheet and the gallery.
jest.mock('react-native-view-shot', () => ({ captureRef: jest.fn(async () => 'file:///cache/art.png') }));
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(async () => true), shareAsync: jest.fn(async () => undefined) }));
jest.mock('expo-media-library', () => ({
  requestPermissionsAsync: jest.fn(async () => ({ granted: true })),
  Asset: { create: jest.fn(async () => ({ id: '1' })) },
}));
