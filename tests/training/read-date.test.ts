import { z } from 'zod';

import { readThrough } from '@/features/training/queries';

jest.mock('@/features/auth/session', () => ({ sessionManager: { getCurrent: () => null } }));
jest.mock('@/features/training/outbox', () => ({ getLocalDb: () => ({}) }));

it('TOG-09: a read is dated when it was asked, however late the answer arrives', async () => {
  const clock = jest.spyOn(Date, 'now').mockReturnValue(1000);

  const read = await readThrough('k', z.number(), async () => {
    clock.mockReturnValue(9000);
    return 1;
  });

  expect(read.fetchedAt).toBe(1000);
  clock.mockRestore();
});
