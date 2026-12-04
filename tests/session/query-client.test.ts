import { MutationObserver, QueryClient } from '@tanstack/react-query';

import * as queryModule from '@/services/query/query-client';
import { queryClient, resetQueryCache } from '@/services/query/query-client';

afterEach(() => {
  queryClient.clear();
});

describe('the module-level QueryClient (AUTH-36)', () => {
  it('exports one QueryClient instance, the same on every access', () => {
    expect(queryClient).toBeInstanceOf(QueryClient);
    expect(queryModule.queryClient).toBe(queryClient);
  });
});

describe('resetQueryCache (AUTH-36)', () => {
  it('aborts the signal of a query that is in flight', async () => {
    let signal: AbortSignal | undefined;
    const fetching = queryClient
      .fetchQuery({
        queryKey: ['slow'],
        queryFn: (context) => {
          signal = context.signal;
          return new Promise<string>(() => undefined); // never settles by itself
        },
      })
      .catch(() => 'cancelled');
    await Promise.resolve();
    expect(signal).toBeDefined();
    expect(signal?.aborted).toBe(false);

    resetQueryCache();

    expect(signal?.aborted).toBe(true);
    await expect(fetching).resolves.toBe('cancelled');
  });

  it('empties the query cache and the mutation cache', async () => {
    queryClient.setQueryData(['diary', '2026-12-04'], { exercises: [1, 2] });
    await new MutationObserver(queryClient, { mutationFn: async (value: string) => value }).mutate('x');
    expect(queryClient.getQueryCache().getAll()).toHaveLength(1);
    expect(queryClient.getMutationCache().getAll()).toHaveLength(1);

    resetQueryCache();

    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
    expect(queryClient.getMutationCache().getAll()).toHaveLength(0);
    expect(queryClient.getQueryData(['diary', '2026-12-04'])).toBeUndefined();
  });

  it('takes effect synchronously and does not reject when called with nothing cached', () => {
    expect(() => resetQueryCache()).not.toThrow();
    queryClient.setQueryData(['k'], 1);
    resetQueryCache();
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0); // already empty on return, no await needed
  });
});
