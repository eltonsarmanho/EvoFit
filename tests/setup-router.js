// expo-router's test loader strips file extensions, so its own rule "+native-intent is not a route" never matches.
jest.mock('expo-router/build/testing-library/context-stubs', () => {
  const actual = jest.requireActual('expo-router/build/testing-library/context-stubs');
  return {
    ...actual,
    requireContextWithOverrides: (dir, overrides) => {
      const context = actual.requireContextWithOverrides(dir, overrides);
      const keys = () => context.keys().filter((key) => key !== '+native-intent');
      return Object.assign((id) => context(id), context, { keys });
    },
  };
});
