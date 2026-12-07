import { Platform } from 'react-native';

// EvoFit design tokens. Every color, size and radius in the UI must come from here,
// so the planned visual-identity refresh only touches this file.
export const palette = {
  light: {
    background: '#F8FAFC',
    surface: '#FFFFFF',
    surfaceMuted: '#F1F5F9',
    border: '#E2E8F0',
    /** Outline that identifies a control (field, empty checkbox): 3:1, where `border` is decoration. */
    borderStrong: '#64748B',
    text: '#0F172A',
    textMuted: '#5B6B82',
    primary: '#2563EB',
    primaryAccent: '#9333EA',
    onPrimary: '#FFFFFF',
    success: '#15803D',
    warning: '#B45309',
    danger: '#DC2626',
    zone0: '#64748B',
    zone1: '#0284C7',
    zone2: '#16A34A',
    zone3: '#A16207',
    zone4: '#EA580C',
    zone5: '#DC2626',
  },
  dark: {
    background: '#0B1220',
    surface: '#111A2E',
    surfaceMuted: '#18233B',
    border: '#243049',
    borderStrong: '#64748B',
    text: '#F1F5F9',
    textMuted: '#94A3B8',
    primary: '#3B82F6',
    primaryAccent: '#A855F7',
    onPrimary: '#0B1220',
    success: '#22C55E',
    warning: '#F59E0B',
    danger: '#EF4444',
    zone0: '#64748B',
    zone1: '#38BDF8',
    zone2: '#4ADE80',
    zone3: '#FACC15',
    zone4: '#FB923C',
    zone5: '#F87171',
  },
} as const;

export type ThemeColors = { [K in keyof typeof palette.light]: string };

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 12, lg: 16, pill: 999 } as const;
export const typography = {
  title: { fontSize: 28, fontWeight: '700' as const },
  heading: { fontSize: 20, fontWeight: '600' as const },
  body: { fontSize: 16, fontWeight: '400' as const },
  caption: { fontSize: 13, fontWeight: '400' as const },
};

/** Smallest touch target: 44 pt on iOS (HIG), 48 dp on Android (Material). */
export const minTouch = Platform.OS === 'android' ? 48 : 44;

/** From this font factor on, side by side controls stack and the calendar becomes a list. */
export const largeText = 1.5;
