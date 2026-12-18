import { apiClient } from '@/services/api/client';
import { parse } from '@/services/endpoints/parse';
import {
  loginResponseSchema,
  refreshResponseSchema,
  sessionUserSchema,
  type LoginResponse,
  type RefreshResponse,
  type SessionUser,
} from '@/services/session/schemas';

const LOGOUT_TIMEOUT_MS = 5000;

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

/** Erases the student's account and data on the server. The password only travels in this body. */
export async function deleteAccount(password: string): Promise<void> {
  await apiClient.post('/auth/mobile/delete-account', { password });
}

/** Asks the server to e-mail a link to set a new password. It answers the same whether the account exists or not. */
export async function requestPasswordReset(email: string): Promise<void> {
  await apiClient.post('/auth/forgot-password', { email });
}
