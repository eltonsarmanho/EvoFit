module.exports = {
  preset: 'jest-expo',
  globalSetup: '<rootDir>/tests/global-setup.js',
  setupFiles: ['<rootDir>/tests/setup-env.js', '<rootDir>/tests/setup-async-storage.js', '<rootDir>/tests/setup-netinfo.js', '<rootDir>/tests/setup-youtube.js', '<rootDir>/tests/setup-router.js', '<rootDir>/tests/setup-date-picker.js', '<rootDir>/tests/setup-font.js', '<rootDir>/tests/setup-share.js', '<rootDir>/tests/setup-audio.js'],
  testMatch: ['<rootDir>/tests/**/*.test.ts?(x)'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    // the package's `react-native` field points to an .mjs build that Jest does not load
    '^lucide-react-native$': '<rootDir>/node_modules/lucide-react-native/dist/cjs/lucide-react-native.js',
  },
};
