import { classify } from '@/features/training/outbox/classify';
import { AppApiError } from '@/services/api/errors';

const http = (status: number, retryAfter?: number) =>
  new AppApiError('http', retryAfter === undefined ? { status } : { status, retryAfter });

describe('classify (TRAIN-28, TRAIN-29, TRAIN-32)', () => {
  it('TRAIN-28: a network failure is retried', () => {
    expect(classify(new AppApiError('network'))).toEqual({ action: 'retry' });
  });

  it.each([408, 500, 502, 503, 504, 599])('TRAIN-28: HTTP %i is retried', (status) => {
    expect(classify(http(status))).toEqual({ action: 'retry' });
  });

  it('TRAIN-28: HTTP 429 is retried and carries retryAfter', () => {
    expect(classify(http(429, 30))).toEqual({ action: 'retry', retryAfter: 30 });
  });

  it('TRAIN-28: HTTP 429 without retryAfter is a plain retry', () => {
    expect(classify(http(429))).toEqual({ action: 'retry' });
  });

  it.each([400, 404, 422, 403, 409, 410, 413, 418, 499])('TRAIN-29: HTTP %i needs attention', (status) => {
    expect(classify(http(status))).toEqual({ action: 'attention', status });
  });

  it('TRAIN-29: a 401 is never a definitive failure', () => {
    expect(classify(http(401)).action).toBe('retry');
  });

  it('TRAIN-32: an expired session pauses', () => {
    expect(classify(new AppApiError('session_expired'))).toEqual({ action: 'pause' });
  });

  it('retries an invalid response (never discards the record)', () => {
    expect(classify(new AppApiError('invalid_response'))).toEqual({ action: 'retry' });
  });

  it('retries an HTTP error without status', () => {
    expect(classify(new AppApiError('http')).action).toBe('retry');
  });

  it.each([new Error('boom'), 'text', null, undefined, 42, {}])('retries an unknown error (%p)', (error) => {
    expect(classify(error)).toEqual({ action: 'retry' });
  });
});
