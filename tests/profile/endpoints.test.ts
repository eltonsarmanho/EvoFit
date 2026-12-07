import { apiClient } from '@/services/api/client';
import {
  completePolarConnection,
  disconnectPolar,
  getPolarState,
  startPolarConnection,
  syncPolarActivities,
} from '@/services/endpoints/polar';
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

it('asks for the login page and refuses an address that is not the Polar one (POL-02)', async () => {
  const url = 'https://flow.polar.com/oauth2/authorization?state=s';
  fake.on('POST', '/devices/polar/mobile/authorize', { data: { authorization_url: url } });
  await expect(startPolarConnection('evofit://polar')).resolves.toBe(url);
  expect(fake.calls[0].json).toEqual({ return_url: 'evofit://polar' });

  fake.on('POST', '/devices/polar/mobile/authorize', { data: { authorization_url: 'https://flow.polar.com.evil.example/x' } });
  await expect(startPolarConnection('evofit://polar')).rejects.toMatchObject({ kind: 'invalid_response' });
});

it('sends the code only in the body, and disconnects (POL-08, POL-15)', async () => {
  fake.on('POST', '/devices/polar/mobile/complete', { data: { status: 'success' } });
  fake.on('DELETE', '/devices/polar/mobile', { data: { status: 'success' } });

  await completePolarConnection('c', 's');
  await disconnectPolar();

  expect(fake.calls[0].json).toEqual({ code: 'c', state: 's' });
  expect(fake.calls[0].params).toBeUndefined();
  expect(fake.calls[1].method).toMatch(/delete/i);
});

it('keeps the last successful sync, which the automatic sync depends on (POL-16)', async () => {
  fake.on('GET', '/devices/polar/credentials', { data: { is_authorized: true, last_successful_sync: '2026-12-07T10:00:00Z' } });

  await expect(getPolarState()).resolves.toEqual({ is_authorized: true, last_successful_sync: '2026-12-07T10:00:00Z' });
});
