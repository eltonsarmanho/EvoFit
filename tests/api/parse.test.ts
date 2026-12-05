import { z } from 'zod';

import { AppApiError } from '@/services/api/errors';
import { parse } from '@/services/endpoints/parse';

const schema = z.object({ id: z.number().int(), name: z.string() });

function failure(run: () => unknown): AppApiError {
  try {
    run();
  } catch (error) {
    return error as AppApiError;
  }
  throw new Error('expected parse to throw');
}

describe('parse (TRAIN-01 response validation)', () => {
  it('returns the validated data', () => {
    expect(parse(schema, { id: 1, name: 'Supino' })).toEqual({ id: 1, name: 'Supino' });
  });

  it('throws AppApiError invalid_response when the body does not match the schema', () => {
    const error = failure(() => parse(schema, { id: 'x', name: 'Supino' }));
    expect(error).toBeInstanceOf(AppApiError);
    expect(error.kind).toBe('invalid_response');
  });

  it('never carries the received body in the message or in any property', () => {
    const error = failure(() => parse(schema, { id: 'SECRET-VALUE', name: 'SECRET-NAME' }));
    const dump = [error.message, JSON.stringify(error), ...Object.values(error).map(String), error.stack ?? ''];
    for (const text of dump) {
      expect(text).not.toContain('SECRET-VALUE');
      expect(text).not.toContain('SECRET-NAME');
    }
    expect(Object.keys(error).sort()).toEqual(['kind']);
  });
});
