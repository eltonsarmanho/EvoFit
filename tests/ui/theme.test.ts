import { palette, type ThemeColors } from '@/theme/tokens';

const ZONES = ['zone0', 'zone1', 'zone2', 'zone3', 'zone4', 'zone5'] as const;

describe('DIARY-08: heart-rate zone tokens', () => {
  it.each(['light', 'dark'] as const)('%s palette has the six zone keys with a valid hex', (name) => {
    ZONES.forEach((key) => {
      expect(palette[name][key]).toMatch(/^#[0-9A-Fa-f]{6}$/);
    });
  });

  it('both palettes have the same list of keys', () => {
    expect(Object.keys(palette.dark).sort()).toEqual(Object.keys(palette.light).sort());
  });

  it('ThemeColors includes the zone keys', () => {
    const colors: Pick<ThemeColors, (typeof ZONES)[number]> = palette.light;
    expect(Object.keys(colors)).toEqual(expect.arrayContaining([...ZONES]));
  });
});

// WCAG 2.x relative luminance and contrast ratio.
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((index) => {
    const channel = parseInt(hex.slice(index, index + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(foreground: string, background: string): number {
  const [light, dark] = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}

describe('DUNS-11: the success color is readable as text (WCAG AA, 4.5:1)', () => {
  it.each(['light', 'dark'] as const)('%s success has contrast >= 4.5 on background, surface and surfaceMuted', (name) => {
    const colors = palette[name];
    for (const background of [colors.background, colors.surface, colors.surfaceMuted]) {
      expect(contrast(colors.success, background)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('the contrast helper matches known values', () => {
    expect(contrast('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrast('#FFFFFF', '#FFFFFF')).toBeCloseTo(1, 5);
  });
});

describe('WCAG 1.4.3: the warning text', () => {
  const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((at) => {
      const channel = parseInt(hex.slice(at, at + 2), 16) / 255;
      return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ratio = (a: string, b: string) => {
    const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (high + 0.05) / (low + 0.05);
  };

  it.each(['light', 'dark'] as const)('%s: at least 4.5:1 on every background', (name) => {
    for (const background of ['background', 'surface', 'surfaceMuted'] as const) {
      expect(ratio(palette[name].warning, palette[name][background])).toBeGreaterThanOrEqual(4.5);
    }
  });
});
