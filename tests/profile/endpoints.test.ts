import { apiClient } from '@/services/api/client';
import { getPolarState, syncPolarActivities } from '@/services/endpoints/polar';
import { getProfile, setPassword, updateProfile } from '@/services/endpoints/profile';

import { installFakeAdapter, type FakeAdapter } from '../support/fake-adapter';

const data = { name: 'Ana', email: 'a@b.com', birthdate: null, gender: null, height: null, weight: null };

let fake: FakeAdapter;
beforeEach(() => {
  fake = installFakeAdapter(apiClient);
});
afterEach(() => fake.uninstall());

it('reads the profile and drops what the app does not use', async () => {
  fake.on('GET', '/users/profile', { data: { data: { ...data, has_password: true, polar_user_id: 9 } } });

  await expect(getProfile()).resolves.toEqual({ ...data, has_password: true });
});

it('sends only the patch, without any user id (PROF-02)', async () => {
  fake.on('PUT', '/users/profile', { data: { message: 'ok', data } });

  await updateProfile({ height: null });

  expect(fake.calls[0].json).toEqual({ height: null });
  expect(fake.calls[0].params).toBeUndefined();
});

it('sends the passwords only in the body (PROF-12)', async () => {
  fake.on('PUT', '/auth/set-password', { data: { message: 'ok' } });

  await setPassword('antiga123', 'nova12345');

  expect(fake.calls[0].json).toEqual({
    current_password: 'antiga123',
    new_password: 'nova12345',
    confirm_password: 'nova12345',
  });
  expect(fake.calls[0].params).toBeUndefined();
  expect(fake.calls[0].url).not.toContain('nova12345');
});

it('reads the Polar state and syncs with a long timeout', async () => {
  fake.on('GET', '/devices/polar/credentials', { data: { is_authorized: true, has_credentials: true } });
  fake.on('POST', '/devices/sync', { data: { success: true, saved: 2, updated: 1 } });

  await expect(getPolarState()).resolves.toEqual({ is_authorized: true });
  await expect(syncPolarActivities()).resolves.toEqual({ success: true, saved: 2, updated: 1 });
  expect(fake.calls[1].timeout).toBe(120_000);
  expect(fake.calls[1].json).toEqual({ device_type: 'Polar' });
});
