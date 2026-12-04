/* global jest */
// Global AsyncStorage mock (jest setupFile). Tests that touch AsyncStorage, directly or not,
// call `AsyncStorage.clear()` in `beforeEach`.
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
