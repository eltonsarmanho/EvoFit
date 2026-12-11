import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { palette } from '@/theme/tokens';

const root = path.join(__dirname, '../..');
const { expo } = JSON.parse(readFileSync(path.join(root, 'app.json'), 'utf8'));
const splash = expo.plugins.find((plugin: unknown) => Array.isArray(plugin) && plugin[0] === 'expo-splash-screen')[1];
const exists = (file: string) => existsSync(path.join(root, file));

describe('BRAND-05: icon and splash', () => {
  it('the splash is the logo on the background of each theme', () => {
    expect(splash.backgroundColor).toBe(palette.light.background);
    expect(splash.dark.backgroundColor).toBe(palette.dark.background);
    expect(splash.imageWidth).toBe(180);
    expect(splash.image).toBe('./assets/images/splash-icon-light.png');
    expect(splash.dark.image).toBe('./assets/images/splash-icon.png');
  });

  it('the Android adaptive icon sits on the night color', () => {
    expect(expo.android.adaptiveIcon.backgroundColor).toBe(palette.dark.background);
  });

  it.each([expo.icon, splash.image, splash.dark.image, expo.android.adaptiveIcon.foregroundImage, expo.android.adaptiveIcon.backgroundImage, expo.android.adaptiveIcon.monochromeImage, expo.web.favicon])(
    'the file %s exists',
    (file: string) => {
      expect(exists(file.replace('./', ''))).toBe(true);
    },
  );

  it.each(['assets/brand/evofit-logo-dark.png', 'assets/brand/evofit-logo-light.png', 'assets/brand/evofit-nexus-dark.png', 'assets/brand/evofit-nexus-light.png'])('the logo %s exists', (file) => {
    expect(exists(file)).toBe(true);
  });

  it('the official files and the design system are kept in the repository', () => {
    for (const file of ['design/EvoFit-design-system.md', 'design/brand/LogoOficial.jpeg', 'design/brand/nexus/logo-original.png', 'design/brand/nexus/logo-original-variacao-branca.png']) {
      expect(exists(file)).toBe(true);
    }
  });
});
