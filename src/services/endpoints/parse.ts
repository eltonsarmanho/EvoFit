import type { z } from 'zod';

import { AppApiError } from '@/services/api/errors';

/** Validates a response body; a mismatch never carries the received body (AUTH-11, AUTH-51). */
export function parse<S extends z.ZodType>(schema: S, data: unknown): z.output<S> {
  const result = schema.safeParse(data);
  if (!result.success) throw new AppApiError('invalid_response');
  return result.data;
}
