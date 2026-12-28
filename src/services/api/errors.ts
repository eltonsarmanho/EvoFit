import { AxiosHeaders, isAxiosError } from 'axios';

export type AppApiErrorKind = 'session_expired' | 'network' | 'http' | 'invalid_response';

const MESSAGES: Record<AppApiErrorKind, string> = {
  session_expired: 'Session expired',
  network: 'Network request failed',
  http: 'HTTP request failed',
  invalid_response: 'Invalid response from server',
};

const DEFAULT_RETRY_AFTER_SECONDS = 60;
const TOKEN_INVALID_DETAIL = 'Token inválido ou expirado';

/**
 * The only error type that leaves `services/api` (AUTH-51, AD-003). It carries
 * `kind`, and `status`/`retryAfter` when set. Never `config`, headers, bodies or `cause`.
 */
export class AppApiError extends Error {
  readonly kind: AppApiErrorKind;
  readonly status?: number;
  readonly retryAfter?: number;

  constructor(kind: AppApiErrorKind, extra: { status?: number; retryAfter?: number } = {}) {
    super(MESSAGES[kind]);
    this.kind = kind;
    if (extra.status !== undefined) this.status = extra.status;
    if (extra.retryAfter !== undefined) this.retryAfter = extra.retryAfter;
  }
}
// On the prototype so `name` stays out of `Object.keys` and JSON.
AppApiError.prototype.name = 'AppApiError';

function parseRetryAfter(headers: unknown): number {
  const raw = AxiosHeaders.from(headers as never).get('retry-after');
  const text = typeof raw === 'string' || typeof raw === 'number' ? String(raw).trim() : '';
  if (!/^\d+$/.test(text)) return DEFAULT_RETRY_AFTER_SECONDS;
  const seconds = Number(text);
  return seconds > 0 ? seconds : DEFAULT_RETRY_AFTER_SECONDS;
}

/** Converts anything thrown by the HTTP layer into an `AppApiError`. */
export function toAppApiError(error: unknown): AppApiError {
  if (error instanceof AppApiError) return error;
  // A cancellation (CanceledError) is an AxiosError without a response, so it lands in 'network'.
  if (isAxiosError(error)) {
    const response = error.response;
    if (!response) return new AppApiError('network');
    if (response.status === 429) {
      return new AppApiError('http', { status: 429, retryAfter: parseRetryAfter(response.headers) });
    }
    return new AppApiError('http', { status: response.status });
  }
  // ZodError and anything unexpected: never forward the original message.
  return new AppApiError('invalid_response');
}

/** A request that asks for bytes (the report) gets the error body as bytes too. UTF-8, on any engine. */
function jsonBody(data: unknown): unknown {
  if (!(data instanceof ArrayBuffer)) return data;
  try {
    return JSON.parse(decodeURIComponent(Array.from(new Uint8Array(data), (b) => `%${b.toString(16).padStart(2, '0')}`).join('')));
  } catch {
    return undefined;
  }
}

/** True only for a 401 whose `detail` is exactly "Token inválido ou expirado" (AUTH-53). */
export function isTokenInvalid401(error: unknown): boolean {
  if (!isAxiosError(error) || error.response?.status !== 401) return false;
  const data = jsonBody(error.response.data);
  return typeof data === 'object' && data !== null && (data as { detail?: unknown }).detail === TOKEN_INVALID_DETAIL;
}
