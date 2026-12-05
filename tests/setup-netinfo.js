/* global jest */
// Global NetInfo mock (jest setupFile): the real module needs the native side. Tests that drive the
// connection state use this same mock and call its `addEventListener` handlers.
jest.mock('@react-native-community/netinfo', () =>
  require('@react-native-community/netinfo/jest/netinfo-mock.js'),
);
