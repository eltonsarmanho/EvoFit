export const STORE_URL = {
  ios: 'https://apps.apple.com/br/app/id6844738273',
  android: 'https://play.google.com/store/apps/details?id=com.eltonsarmanho.evofit',
} as const;

const VERSION = /^\d+\.\d+\.\d+$/;

/** True when `published` is above `installed`, compared number by number; false when either is not a version. */
export function isNewer(published: string, installed: string): boolean {
  if (!VERSION.test(published) || !VERSION.test(installed)) return false;
  const [a, b] = [published, installed].map((version) => version.split('.').map(Number));
  const at = a.findIndex((part, index) => part !== b[index]);
  return at >= 0 && a[at] > b[at];
}
