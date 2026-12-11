import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

import { render, screen } from '@testing-library/react-native';
import * as ReactNative from 'react-native';

import { AppLogo } from '@/components/brand/app-logo';
import { SetNumber } from '@/features/training/components/set-number';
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

describe('BRAND-06: primary is a fill, link is the foreground', () => {
  // The dark `primary` is 2,9:1 on a card, so a border, a dot, an icon, a text or a bar on a card uses `link`. `primary`
  // stays for fills, buttons, the selected segment and the spinners, which sit on the plain background (3,4:1).
  // A spinner of the multi-line kind has the color on a line of its own.
  const allowed = [/backgroundColor/, /ActivityIndicator/, /tintColor/, /trackColor/, /^\s*color=\{colors\.primary\}$/];
  const byFile: Record<string, RegExp> = {
    'choice.tsx': /borderColor: checked \? colors\.primary/,
    'segmented-control.tsx': /borderColor: selected \? colors\.primary/,
  };

  it('every `colors.primary` in src is one of those uses', () => {
    const offenders = sources(path.join(__dirname, '../../src'), ['.tsx']).flatMap((file) =>
      readFileSync(file, 'utf8')
        .split('\n')
        .filter((line) => line.includes('colors.primary'))
        .filter((line) => !allowed.some((rule) => rule.test(line)) && !byFile[path.basename(file)]?.test(line))
        .map((line) => `${path.basename(file)}: ${line.trim()}`),
    );
    expect(offenders).toEqual([]);
  });

  it.each(['dark', 'light'] as const)('the %s theme has a `link` that reads on a card (3:1 for marks, 4.5:1 for text on the surface)', (theme) => {
    const luminance = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((at) => {
        const channel = parseInt(hex.slice(at, at + 2), 16) / 255;
        return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const ratio = (a: string, b: string) => (Math.max(luminance(a), luminance(b)) + 0.05) / (Math.min(luminance(a), luminance(b)) + 0.05);
    expect(ratio(palette[theme].link, palette[theme].surface)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(palette[theme].link, palette[theme].surfaceMuted)).toBeGreaterThanOrEqual(3);
  });
});

describe('BRAND-06: the text on the green is onSuccess', () => {
  it('a concluded set number is dark on the dark theme green (white would be 1,9:1)', async () => {
    const spy = jest.spyOn(ReactNative, 'useColorScheme').mockReturnValue('dark');
    await render(<SetNumber index={0} checked onToggle={jest.fn()} />);

    expect(ReactNative.StyleSheet.flatten(screen.getByText('1').props.style).color).toBe(palette.dark.onSuccess);
    spy.mockRestore();
  });

  it('the week check mark on the green is onSuccess too', () => {
    const source = readFileSync(path.join(__dirname, '../../src/features/home/components/week-card.tsx'), 'utf8');
    expect(source).toContain('color={colors.onSuccess}');
    expect(source).not.toContain('colors.onPrimary');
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

  it('uses the file of the variant and the theme', async () => {
    const name = () => JSON.stringify(source());
    for (const [variant, theme, file] of [
      ['wordmark', 'dark', 'evofit-logo-dark.png'],
      ['wordmark', 'light', 'evofit-logo-light.png'],
      ['nexus', 'dark', 'evofit-nexus-dark.png'],
      ['nexus', 'light', 'evofit-nexus-light.png'],
    ] as const) {
      scheme(theme);
      const view = await render(<AppLogo variant={variant} />);
      expect(name()).toContain(file);
      await view.unmount();
    }
  });

  it('the wordmark is left aligned and the nexus is centered', async () => {
    scheme('dark');
    const view = await render(<AppLogo />);
    expect(screen.getByLabelText('EvoFit').props.contentPosition).toEqual({ top: '50%', left: 0 });
    await view.unmount();

    await render(<AppLogo variant="nexus" />);
    expect(screen.getByLabelText('EvoFit').props.contentPosition).toEqual({ top: '50%', left: '50%' });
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
