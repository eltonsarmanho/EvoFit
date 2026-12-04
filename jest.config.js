module.exports = {
  preset: 'jest-expo',
  setupFiles: ['<rootDir>/tests/setup-env.js', '<rootDir>/tests/setup-async-storage.js'],
  testMatch: ['<rootDir>/tests/**/*.test.ts?(x)'],
  moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1' },
};
