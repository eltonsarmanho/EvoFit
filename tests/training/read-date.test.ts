import { z } from 'zod';

import { prefetchToday, readThrough } from '@/features/training/queries';
import { getDayExercises } from '@/services/endpoints/diary';
import { putResponse } from '@/services/local-store/response-cache-repo';

jest.mock('@/features/auth/session', () => ({ sessionManager: { getCurrent: () => null } }));
jest.mock('@/features/training/outbox', () => ({ getLocalDb: () => ({}) }));
jest.mock('@/services/endpoints/diary', () => ({ ...jest.requireActual('@/services/endpoints/diary'), getDayExercises: jest.fn() }));
jest.mock('@/services/local-store/response-cache-repo', () => ({ putResponse: jest.fn(), getResponse: jest.fn() }));

it('TOG-09: a read is dated when it was asked, however late the answer arrives', async () => {
  const clock = jest.spyOn(Date, 'now').mockReturnValue(1000);

  const read = await readThrough('k', z.number(), async () => {
    clock.mockReturnValue(9000);
    return 1;
  });

  expect(read.fetchedAt).toBe(1000);
  clock.mockRestore();
});

it('TOG-09: the warm-up copy is dated when asked too', async () => {
  const clock = jest.spyOn(Date, 'now').mockReturnValue(1000);
  jest.mocked(getDayExercises).mockImplementation(async () => {
    clock.mockReturnValue(9000);
    return {} as Awaited<ReturnType<typeof getDayExercises>>;
  });

  await prefetchToday('7');

  expect(jest.mocked(putResponse).mock.calls.at(-1)?.[4]).toBe(1000);
  clock.mockRestore();
});
