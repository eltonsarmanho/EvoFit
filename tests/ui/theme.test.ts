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
