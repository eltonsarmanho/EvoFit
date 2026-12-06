import { z } from 'zod';

import { AppApiError } from '@/services/api/errors';

/** Validates a response body; a mismatch never carries the received body (AUTH-11, AUTH-51). */
export function parse<S extends z.ZodType>(schema: S, data: unknown): z.output<S> {
  const result = schema.safeParse(data);
  if (!result.success) throw new AppApiError('invalid_response');
  return result.data;
}

/** A day as `YYYY-MM-DD`: anything else is an invalid response, never a chart that cannot place the point (EVO-22). */
export const isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}/);
