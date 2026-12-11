import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

import { render, screen } from '@testing-library/react-native';
import * as ReactNative from 'react-native';

import { AppLogo } from '@/components/brand/app-logo';
import { fontFiles } from '@/theme/fonts';
import { fonts, palette, typography } from '@/theme/tokens';

/** Every file under `dir` with one of the extensions. */
function sources(dir: string, extensions: string[]): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return sources(full, extensions);
    return extensions.some((ext) => name.endsWith(ext)) ? [full] : [];
  });
}

describe('BRAND-01: the colors are the design system tokens (section 6.2)', () => {
  it.each([
    ['dark', { background: '#0A0D1F', surface: '#1B1F33', surfaceMuted: '#252A42', border: '#2B3150', borderStrong: '#767EA1', text: '#F1F2F6', textMuted: '#9AA0B4', primary: '#3D4FFF', link: '#7C88FF', primaryAccent: '#22D3EE', onPrimary: '#FFFFFF', warning: '#FBBF24', danger: '#F87171' }],
    ['light', { background: '#FFFFFF', surface: '#F1F2F6', surfaceMuted: '#E6E8EF', border: '#D9DCE6', borderStrong: '#858BA3', text: '#0A0D1F', textMuted: '#4A5068', primary: '#0E21E0', link: '#0E21E0', primaryAccent: '#0E7490', onPrimary: '#FFFFFF', warning: '#9A4A07', danger: '#B91C1C' }],
  ] as const)('%s theme', (theme, expected) => {
    expect(palette[theme]).toMatchObject(expected);
  });

  it('the success green of the dark theme is the system one, with dark text on it', () => {
    expect(palette.dark.success).toBe('#34D399');
    expect(palette.dark.onSuccess).toBe('#0A0D1F');
    expect(palette.light.onSuccess).toBe('#FFFFFF');
  });

  it('the two themes define the same names', () => {
    expect(Object.keys(palette.dark)).toEqual(Object.keys(palette.light));
  });
});

describe('BRAND-02, BRAND-03: Exo 2 for titles and Inter for the text (section 7)', () => {
  it('the mobile scale: title 28/34, heading 20/26, body 16/24, caption 12/16', () => {
    expect(typography.title).toEqual({ fontFamily: 'Exo2_700Bold', fontSize: 28, lineHeight: 34 });
    expect(typography.heading).toEqual({ fontFamily: 'Exo2_700Bold', fontSize: 20, lineHeight: 26 });
    expect(typography.body).toEqual({ fontFamily: 'Inter_400Regular', fontSize: 16, lineHeight: 24 });
    expect(typography.caption).toEqual({ fontFamily: 'Inter_500Medium', fontSize: 12, lineHeight: 16 });
  });

  it('every family a style can use is a font file that is loaded at startup', () => {
    expect(Object.keys(fontFiles).sort()).toEqual(Object.values(fonts).sort());
    for (const file of Object.values(fontFiles)) expect(file).toBeTruthy();
  });

  it('no style takes a fontWeight: a weight is a font file, and a custom font plus a weight is bold twice on Android', () => {
    const offenders = sources(path.join(__dirname, '../../src'), ['.ts', '.tsx']).filter((file) => /fontWeight/.test(readFileSync(file, 'utf8')));
    expect(offenders).toEqual([]);
  });

  it('only the four font files are bundled', () => {
    const imports = sources(path.join(__dirname, '../../src'), ['.ts', '.tsx']).flatMap((file) =>
      [...readFileSync(file, 'utf8').matchAll(/from '(@expo-google-fonts\/[^']+)'/g)].map((match) => match[1]),
    );
    expect(imports.sort()).toEqual(['@expo-google-fonts/exo-2/700Bold', '@expo-google-fonts/inter/400Regular', '@expo-google-fonts/inter/500Medium', '@expo-google-fonts/inter/600SemiBold']);
  });
});

describe('BRAND-04: the logo follows the theme', () => {
  let spy: jest.SpyInstance | undefined;
  afterEach(() => spy?.mockRestore());
  const scheme = (value: 'dark' | 'light') => {
    spy?.mockRestore();
    spy = jest.spyOn(ReactNative, 'useColorScheme').mockReturnValue(value);
  };
  const source = () => screen.getByLabelText('EvoFit').props.source as number;

  it('the wordmark is a 112 by 24 image named "EvoFit", left aligned', async () => {
    scheme('dark');
    await render(<AppLogo />);

    expect(screen.getByLabelText('EvoFit').props.accessibilityRole).toBe('image');
    expect(ReactNative.StyleSheet.flatten(screen.getByLabelText('EvoFit').props.style)).toMatchObject({ width: 112, height: 24 });
  });

  it('shows another file in the dark and in the light theme, for both variants', async () => {
    const files: Record<string, number> = {};
    for (const variant of ['wordmark', 'nexus'] as const) {
      for (const theme of ['dark', 'light'] as const) {
        scheme(theme);
        const view = await render(<AppLogo variant={variant} />);
        files[`${variant}-${theme}`] = source();
        await view.unmount();
      }
    }
    expect(new Set(Object.values(files)).size).toBe(4);
  });

  it('the nexus variant is wider and centered', async () => {
    scheme('light');
    await render(<AppLogo variant="nexus" />);

    expect(ReactNative.StyleSheet.flatten(screen.getByLabelText('EvoFit').props.style)).toMatchObject({ width: 240, alignSelf: 'center' });
  });
});
