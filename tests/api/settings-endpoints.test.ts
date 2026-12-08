import { apiClient } from '@/services/api/client';
import { getSettings, putSettings } from '@/services/endpoints/settings';

import { installFakeAdapter, type FakeAdapter } from '../support/fake-adapter';

let fake: FakeAdapter;
beforeEach(() => {
  fake = installFakeAdapter(apiClient);
});
afterEach(() => fake.uninstall());

it('CONF-08: writes only the given fields with PUT /users/settings', async () => {
  fake.on('PUT', '/users/settings', { data: {} });

  await putSettings({ rest_timer_enabled: true });

  expect(fake.calls.map((call) => [call.method, call.url.endsWith('/users/settings'), call.json])).toEqual([
    ['PUT', true, { rest_timer_enabled: true }],
  ]);
});

it('CONF-10: reads the two choices and refuses an unknown appearance', async () => {
  const body = { appearance: 'dark', rest_timer_enabled: false };
  fake.on('GET', '/users/settings', { data: body }, { data: { ...body, appearance: 'blue' } });

  expect(await getSettings()).toEqual(body);
  await expect(getSettings()).rejects.toMatchObject({ kind: 'invalid_response' });
});
