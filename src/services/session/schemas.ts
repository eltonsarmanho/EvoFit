import { z } from 'zod';

export const sessionUserSchema = z.object({
  id: z.number().int(),
  name: z.string().nullable(),
  email: z.string(),
  admin: z.boolean(),
  super_admin: z.boolean(),
});
export type SessionUser = z.infer<typeof sessionUserSchema>;

const token = z.string().min(1);

/** Body of `POST /auth/mobile/login` (AUTH-11). */
export const loginResponseSchema = z.object({
  access_token: token,
  refresh_token: token,
  token_type: z.literal('bearer'),
  user: sessionUserSchema,
});
export type LoginResponse = z.infer<typeof loginResponseSchema>;

/** Body of `POST /auth/mobile/refresh`: `user` is optional and never fails the parse (AUTH-26). */
export const refreshResponseSchema = z.object({
  access_token: token,
  refresh_token: token,
  user: sessionUserSchema.optional().catch(undefined),
});
export type RefreshResponse = z.infer<typeof refreshResponseSchema>;

/** The single item kept in SecureStore (AUTH-16). */
export const storedSessionSchema = z.object({
  accessToken: z.string().regex(/^[^.]+\.[^.]+\.[^.]+$/),
  refreshToken: token,
  user: sessionUserSchema,
});
export type StoredSession = z.infer<typeof storedSessionSchema>;
