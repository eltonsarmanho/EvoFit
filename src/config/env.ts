import { z } from 'zod';

const schema = z.object({
  apiUrl: z
    .string()
    .url()
    .transform((value) => value.replace(/\/+$/, '')),
  /** Optional address of the website, offered for what is only done there. */
  webUrl: z.preprocess((value) => value || undefined, z.string().url().regex(/^https?:\/\//i).optional()),
});

/** Validates the raw value; exported for tests. */
export function parseEnv(apiUrl: string | undefined, webUrl?: string) {
  return schema.parse({ apiUrl, webUrl });
}

// Expo inlines only literal `process.env.EXPO_PUBLIC_*` references, so keep it explicit.
export const env = parseEnv(process.env.EXPO_PUBLIC_API_URL, process.env.EXPO_PUBLIC_WEB_URL);
