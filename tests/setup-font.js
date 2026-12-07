// The React Native test mock reports a font twice the default. Tests run at the default size unless they set it.
jest.mock('@/theme/use-font-scale', () => ({ useFontScale: () => globalThis.testFontScale ?? 1 }));
