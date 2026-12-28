import { AxiosError, AxiosHeaders, CanceledError } from 'axios';
import { z } from 'zod';

import { AppApiError, isTokenInvalid401, toAppApiError } from '@/services/api/errors';

const SECRETS = ['Bearer SECRET-ACCESS', 'pw-secret', 'rt-secret', 'detail-secret'];

function httpError(
  status: number,
  data: unknown = undefined,
  headers: Record<string, string> = {},
): AxiosError {
  const config = {
    url: '/auth/mobile/login',
    method: 'post',
    headers: new AxiosHeaders({ Authorization: 'Bearer SECRET-ACCESS' }),
    data: JSON.stringify({ password: 'pw-secret', refresh_token: 'rt-secret' }),
  } as never;
  const response = { status, statusText: '', data, headers: new AxiosHeaders(headers), config };
  return new AxiosError(`Request failed with status code ${status}`, 'ERR_BAD_REQUEST', config, {}, response);
}

describe('AppApiError (AUTH-51)', () => {
  it('exposes only kind when status and retryAfter are not set', () => {
    expect(Object.keys(new AppApiError('network'))).toEqual(['kind']);
  });

  it('exposes kind and status when status is set', () => {
    expect(Object.keys(new AppApiError('http', { status: 500 })).sort()).toEqual(['kind', 'status']);
  });

  it('exposes kind, status and retryAfter when all are set', () => {
    const error = new AppApiError('http', { status: 429, retryAfter: 30 });
    expect(Object.keys(error).sort()).toEqual(['kind', 'retryAfter', 'status']);
    expect(error.retryAfter).toBe(30);
  });

  it('uses a fixed message per kind and carries no cause', () => {
    const kinds = ['session_expired', 'network', 'http', 'invalid_response'] as const;
    const messages = kinds.map((kind) => new AppApiError(kind).message);
    expect(new Set(messages).size).toBe(4);
    expect(new AppApiError('http', { status: 500 }).message).toBe(new AppApiError('http', { status: 404 }).message);
    const error = new AppApiError('network');
    expect('cause' in error).toBe(false);
    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(AppApiError);
  });
});

describe('toAppApiError (AUTH-51, AUTH-08)', () => {
  it('maps an Axios error without response to network', () => {
    const error = new AxiosError('Network Error', 'ERR_NETWORK');
    expect(toAppApiError(error)).toMatchObject({ kind: 'network' });
  });

  it('maps a timeout (ECONNABORTED) to network', () => {
    const error = new AxiosError('timeout of 15000ms exceeded', 'ECONNABORTED');
    expect(toAppApiError(error)).toMatchObject({ kind: 'network' });
  });

  it('maps a cancellation to network', () => {
    expect(toAppApiError(new CanceledError('canceled'))).toMatchObject({ kind: 'network' });
  });

  it('maps an Axios error with response to http with the status', () => {
    const result = toAppApiError(httpError(503));
    expect(result.kind).toBe('http');
    expect(result.status).toBe(503);
    expect(result.retryAfter).toBeUndefined();
  });

  it('maps a ZodError to invalid_response', () => {
    const zodError = z.string().safeParse(1).error;
    expect(toAppApiError(zodError)).toMatchObject({ kind: 'invalid_response' });
  });

  it('returns the same AppApiError object', () => {
    const original = new AppApiError('session_expired');
    expect(toAppApiError(original)).toBe(original);
  });

  it('reads Retry-After as a positive integer on 429', () => {
    const result = toAppApiError(httpError(429, undefined, { 'Retry-After': '120' }));
    expect(result).toMatchObject({ kind: 'http', status: 429, retryAfter: 120 });
  });

  it.each([
    ['absent', undefined],
    ['zero', '0'],
    ['negative', '-5'],
    ['decimal', '1.5'],
    ['text', 'abc'],
  ])('falls back to 60 seconds when Retry-After is %s', (_label, value) => {
    const headers: Record<string, string> = value === undefined ? {} : { 'Retry-After': value };
    expect(toAppApiError(httpError(429, undefined, headers)).retryAfter).toBe(60);
  });

  it('does not set retryAfter for statuses other than 429', () => {
    expect(toAppApiError(httpError(503, undefined, { 'Retry-After': '120' })).retryAfter).toBeUndefined();
  });

  it('leaks no credential through properties, serialization or stack (AUTH-51, AUTH-24)', () => {
    const result = toAppApiError(httpError(401, { detail: 'detail-secret' }));
    const dump = [
      JSON.stringify(result),
      String(result),
      result.stack ?? '',
      ...Object.getOwnPropertyNames(result).map((name) => JSON.stringify((result as never)[name])),
    ].join('\n');
    for (const secret of SECRETS) expect(dump).not.toContain(secret);
    expect(Object.getOwnPropertyNames(result)).not.toContain('cause');
    expect(Object.getOwnPropertyNames(result)).not.toContain('config');
    expect(Object.getOwnPropertyNames(result)).not.toContain('response');
  });

  it('does not carry the message of an unexpected exception (AUTH-12)', () => {
    const result = toAppApiError(new Error('pw-secret'));
    expect(result).toBeInstanceOf(AppApiError);
    expect(`${result.message} ${JSON.stringify(result)}`).not.toContain('pw-secret');
  });
});

describe('isTokenInvalid401 (AUTH-53)', () => {
  const detail = 'Token inválido ou expirado';

  it('is true for 401 with the exact detail', () => {
    expect(isTokenInvalid401(httpError(401, { detail }))).toBe(true);
  });

  it.each([
    ['another detail', 401, { detail: 'Senha atual incorreta' }],
    ['different case', 401, { detail: 'token inválido ou expirado' }],
    ['trailing space', 401, { detail: `${detail} ` }],
    ['leading space', 401, { detail: ` ${detail}` }],
    ['no detail', 401, {}],
    ['absent data', 401, undefined],
    ['text data', 401, detail],
    ['null data', 401, null],
    ['status 403', 403, { detail }],
    ['status 500', 500, { detail }],
  ])('is false for %s', (_label, status, data) => {
    expect(isTokenInvalid401(httpError(status, data))).toBe(false);
  });

  it('is false for an error that is not an Axios error', () => {
    expect(isTokenInvalid401(new Error(detail))).toBe(false);
    expect(isTokenInvalid401(new AxiosError('Network Error', 'ERR_NETWORK'))).toBe(false);
  });
});

it('REL-03: reads the expired token answer also when it comes as bytes', () => {
  const bytes = (text: string) => new TextEncoder().encode(text).buffer;
  expect(isTokenInvalid401(httpError(401, bytes('{"detail":"Token inválido ou expirado"}')))).toBe(true);
  expect(isTokenInvalid401(httpError(401, bytes('{"detail":"Outra coisa"}')))).toBe(false);
  expect(isTokenInvalid401(httpError(401, bytes('<html>')))).toBe(false);
});
