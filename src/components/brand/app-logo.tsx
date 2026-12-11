import { Image } from 'expo-image';
import { StyleSheet } from 'react-native';

import { useTheme } from '@/theme/use-theme';

const WORDMARK = { dark: require('@/../assets/brand/evofit-logo-dark.png'), light: require('@/../assets/brand/evofit-logo-light.png') };
const NEXUS = { dark: require('@/../assets/brand/evofit-nexus-dark.png'), light: require('@/../assets/brand/evofit-nexus-light.png') };

type AppLogoProps = {
  /** `wordmark` is the EVOFIT lettering for the screen header, `nexus` adds the product name for the login. */
  variant?: 'wordmark' | 'nexus';
};

/** The official EvoFit logo in the version that fits the theme: white and blue on dark, dark and blue on light (design system, section 4). */
export function AppLogo({ variant = 'wordmark' }: AppLogoProps) {
  const { scheme } = useTheme();
  const nexus = variant === 'nexus';
  const theme = scheme === 'dark' ? 'dark' : 'light';
  return (
    <Image
      source={(nexus ? NEXUS : WORDMARK)[theme]}
      style={nexus ? styles.nexus : styles.wordmark}
      contentFit="contain"
      contentPosition={nexus ? 'center' : 'left center'}
      accessibilityRole="image"
      accessibilityLabel="EvoFit"
    />
  );
}

// The aspect ratios of the files: the lettering is 600 x 128, the lettering with the product name 1200 x 383.
const styles = StyleSheet.create({
  wordmark: { width: 112, height: 24 },
  nexus: { width: 240, height: 77, alignSelf: 'center' },
});
