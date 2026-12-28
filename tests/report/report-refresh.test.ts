import { apiClient } from '@/services/api/client';
import { installAuthInterceptors } from '@/services/api/auth-interceptors';
import { createSessionManager } from '@/services/session/session-manager';
import { getReport } from '@/services/endpoints/report';

import { installFakeAdapter } from '../support/fake-adapter';
import { createMemorySessionStorage } from '../support/memory-session-storage';

const user = { id: 7, name: 'Ana Souza', email: 'ana@example.com', admin: false, super_admin: false };
const session = { accessToken: 'aaa.bbb.ccc', refreshToken: 'refresh-1', user };
const bytes = (text: string) => new TextEncoder().encode(text).buffer;

it('REL-03: an expired token is renewed once and the report comes on the retry', async () => {
  const manager = createSessionManager({
    storage: createMemorySessionStorage({ stored: session }),
    effects: { revoke: jest.fn(), resetCache: jest.fn() },
  });
  await manager.restore();
  const fake = installFakeAdapter(apiClient);
  const refresh = jest.fn(async () => ({ access_token: 'ddd.eee.fff', refresh_token: 'refresh-2', user }));
  installAuthInterceptors(apiClient, { session: manager, baseUrl: apiClient.defaults.baseURL ?? '', refresh, revoke: jest.fn() });
  fake.on(
    'GET',
    '/student/report',
    { status: 401, data: bytes('{"detail":"Token inválido ou expirado"}') },
    { status: 200, data: bytes('%PDF-1.7') },
  );

  const report = await getReport(30, 'compacto', new AbortController().signal);

  expect(refresh).toHaveBeenCalledTimes(1);
  expect(fake.calls).toHaveLength(2);
  expect(fake.calls[1].headers.authorization).toBe('Bearer ddd.eee.fff');
  expect(report.bytes).toHaveLength(8);
  fake.uninstall();
});
