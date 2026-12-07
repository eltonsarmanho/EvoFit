import { z } from 'zod';

const schema = z.object({
  apiUrl: z
    .string()
    .url()
    .transform((value) => value.replace(/\/+$/, '')),
});

/** Validates the raw value; exported for tests. */
export function parseEnv(apiUrl: string | undefined) {
  return schema.parse({ apiUrl });
}

// Expo inlines only literal `process.env.EXPO_PUBLIC_*` references, so keep it explicit.
export const env = parseEnv(process.env.EXPO_PUBLIC_API_URL);
