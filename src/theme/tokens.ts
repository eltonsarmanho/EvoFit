import { Platform } from 'react-native';

// EvoFit design tokens, from the EvoFit design system v1.1 (`design/EvoFit-design-system.md`, section 6.2). Every
// color, size and radius in the UI must come from here. The names stay the app's own: `background` is the system's
// `bg`, `surfaceMuted` its `surface-hover`, `border` its `line`, `borderStrong` its `line-strong`, `text` its `ink` and
// `textMuted` its `ink-muted`. `ai` is the cyan of progress and evolution, never a button color.
export const palette = {
  light: {
    background: '#FFFFFF',
    surface: '#F1F2F6',
    surfaceMuted: '#E6E8EF',
    border: '#D9DCE6',
    /** Outline that identifies a control (field, empty checkbox): 3:1, where `border` is decoration. */
    borderStrong: '#858BA3',
    text: '#0A0D1F',
    textMuted: '#4A5068',
    primary: '#0E21E0',
    /** Text links and the "Como ler" label: the dark theme's `primary` is too dim for small text. */
    link: '#0E21E0',
    primaryAccent: '#0E7490',
    onPrimary: '#FFFFFF',
    onSuccess: '#FFFFFF',
    success: '#04744F',
    warning: '#9A4A07',
    danger: '#B91C1C',
    zone0: '#64748B',
    zone1: '#0284C7',
    zone2: '#15803D',
    zone3: '#A16207',
    zone4: '#EA580C',
    zone5: '#DC2626',
  },
  dark: {
    background: '#0A0D1F',
    surface: '#1B1F33',
    surfaceMuted: '#252A42',
    border: '#2B3150',
    borderStrong: '#767EA1',
    text: '#F1F2F6',
    textMuted: '#9AA0B4',
    primary: '#3D4FFF',
    link: '#7C88FF',
    primaryAccent: '#22D3EE',
    onPrimary: '#FFFFFF',
    onSuccess: '#0A0D1F',
    success: '#34D399',
    warning: '#FBBF24',
    danger: '#F87171',
    zone0: '#64748B',
    zone1: '#38BDF8',
    zone2: '#4ADE80',
    zone3: '#FACC15',
    zone4: '#FB923C',
    zone5: '#F87171',
  },
} as const;

export type ThemeColors = { [K in keyof typeof palette.light]: string };

/** The opacity of the color laid under a group title, light enough to keep its text at 4,5:1. */
export const groupTint = 0.08;

/** The dim of the page behind a sheet, the same in both themes. */
export const scrim = 'rgba(0, 0, 0, 0.5)';

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 12, lg: 16, pill: 999 } as const;
/** Font files loaded at startup (`src/theme/fonts.ts`): Exo 2 for titles, Inter for the text (design system, section 7). */
export const fonts = {
  display: 'Exo2_700Bold',
  text: 'Inter_400Regular',
  textMedium: 'Inter_500Medium',
  textSemibold: 'Inter_600SemiBold',
} as const;

// Mobile scale of the design system (section 7): title is `h1` (28/34), heading is `h3` (20/26), body 16/24 and
// caption 12/16. A weight is a font file, so a style names the file (`fonts.textSemibold` for the bold text) and never sets a weight.
export const typography = {
  title: { fontFamily: fonts.display, fontSize: 28, lineHeight: 34 },
  heading: { fontFamily: fonts.display, fontSize: 20, lineHeight: 26 },
  body: { fontFamily: fonts.text, fontSize: 16, lineHeight: 24 },
  caption: { fontFamily: fonts.textMedium, fontSize: 12, lineHeight: 16 },
};

/** Smallest touch target: 44 pt on iOS (HIG), 48 dp on Android (Material). */
export const minTouch = Platform.OS === 'android' ? 48 : 44;

/** From this font factor on, side by side controls stack and the calendar becomes a list. */
export const largeText = 1.5;
