import { z } from 'zod';

/** Login form (AUTH-03, AUTH-04): trimmed valid e-mail; password kept as typed, only empty is invalid. */
export const loginFormSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});
export type LoginForm = z.infer<typeof loginFormSchema>;
