import { SHADE } from '@/features/evolution/components/rhythm-chart';
import { groupTint, palette } from '@/theme/tokens';

type Name = keyof typeof palette.light;

/** WCAG relative luminance contrast between two `#RRGGBB` colors. */
function contrast(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((at) => {
      const channel = parseInt(hex.slice(at, at + 2), 16) / 255;
      return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

const SURFACES: Name[] = ['surface', 'background'];
const on = (colors: Name[], backgrounds: Name[]) => colors.flatMap((color) => backgrounds.map((bg) => [color, bg] as const));

/** The pairs the screens use. Text needs 4.5:1, icons, outlines and chart marks need 3:1 (HARD-08). */
const TEXT = [
  ...on(['text', 'textMuted', 'link', 'success', 'warning', 'danger'], SURFACES),
  ...on(['text', 'textMuted'], ['surfaceMuted']),
  ...on(['onPrimary'], ['primary']),
  ...on(['onSuccess'], ['success']),
];
// `primary` is a fill and a spinner on the plain screen (design system 6.3: 2,9:1 on `surface` in the dark theme, so it
// is never the only sign there). Marks that sit on a card use `link`.
const MARKS = [...on(['borderStrong', 'link', 'primaryAccent', 'zone0', 'zone1', 'zone2', 'zone3', 'zone4', 'zone5'], SURFACES), ...on(['link'], ['surfaceMuted'])];

/** `color` laid over `base` at `opacity`, by default the one of a group title. */
function tinted(color: string, base: string, opacity: number = groupTint): string {
  const channel = (hex: string, at: number) => parseInt(hex.slice(at, at + 2), 16);
  return `#${[1, 3, 5]
    .map((at) => Math.round(channel(color, at) * opacity + channel(base, at) * (1 - opacity)).toString(16).padStart(2, '0'))
    .join('')}`;
}

describe.each(['light', 'dark'] as const)('CRG-16: group titles in the %s theme', (theme) => {
  const colors = palette[theme];

  it.each(['success', 'warning', 'textMuted'] as const)('%s on its own tint is at least 4.5:1', (color) => {
    expect(contrast(colors[color], tinted(colors[color], colors.surface))).toBeGreaterThanOrEqual(4.5);
  });
});

describe.each(['light', 'dark'] as const)('EVI-19: the rhythm chart in the %s theme', (theme) => {
  const colors = palette[theme];

  it.each(['above', 'below'] as const)('the lines are at least 3:1 over the shade %s the usual', (side) => {
    const shade = tinted(colors[SHADE[side]], colors.surface, SHADE.opacity[theme]);
    for (const line of [colors.link, colors.textMuted]) expect(contrast(line, shade)).toBeGreaterThanOrEqual(3);
  });
});

describe.each(['light', 'dark'] as const)('HARD-08: contrast in the %s theme', (theme) => {
  const colors = palette[theme];

  it('mark primary on background is at least 3:1', () => {
    expect(contrast(colors.primary, colors.background)).toBeGreaterThanOrEqual(3);
  });

  it.each(TEXT)('text %s on %s is at least 4.5:1', (color, background) => {
    expect(contrast(colors[color], colors[background])).toBeGreaterThanOrEqual(4.5);
  });

  it.each(MARKS)('mark %s on %s is at least 3:1', (color, background) => {
    expect(contrast(colors[color], colors[background])).toBeGreaterThanOrEqual(3);
  });
});
