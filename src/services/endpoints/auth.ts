import type { z } from 'zod';

import { apiClient } from '@/services/api/client';
import { AppApiError } from '@/services/api/errors';
import {
  loginResponseSchema,
  refreshResponseSchema,
  sessionUserSchema,
  type LoginResponse,
  type RefreshResponse,
  type SessionUser,
} from '@/services/session/schemas';

const LOGOUT_TIMEOUT_MS = 5000;

/** Validates a response body; a mismatch never carries the received body (AUTH-11, AUTH-51). */
function parse<S extends z.ZodType>(schema: S, data: unknown): z.output<S> {
  const result = schema.safeParse(data);
  if (!result.success) throw new AppApiError('invalid_response');
  return result.data;
}

export async function login(email: string, password: string): Promise<LoginResponse> {
  const { data } = await apiClient.post('/auth/mobile/login', { email, password });
  return parse(loginResponseSchema, data);
}

export type RefreshTokens = RefreshResponse;

export async function refreshTokens(refreshToken: string): Promise<RefreshTokens> {
  const { data } = await apiClient.post('/auth/mobile/refresh', { refresh_token: refreshToken });
  return parse(refreshResponseSchema, data);
}

export async function logout(refreshToken: string): Promise<void> {
  await apiClient.post('/auth/mobile/logout', { refresh_token: refreshToken }, { timeout: LOGOUT_TIMEOUT_MS });
}

export async function getMe(signal?: AbortSignal): Promise<SessionUser> {
  const { data } = await apiClient.get('/auth/mobile/me', { signal });
  return parse(sessionUserSchema, data);
}
