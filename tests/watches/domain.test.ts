import { watchesView } from '@/features/watches/domain';

const garmin = (extra: object = {}) => ({ has_credentials: true, is_token_valid: true, needs_reauthentication: false, ...extra });
const none = { has_credentials: false };

describe('watchesView (WATCH-01, 02, 03, 05)', () => {
  it('a connected Garmin alone shows only the Garmin', () => {
    expect(watchesView(garmin(), { is_authorized: false })).toEqual({ kind: 'connected', garmin: true, polar: false });
  });

  it('a connected Polar alone shows only the Polar', () => {
    expect(watchesView(none, { is_authorized: true })).toEqual({ kind: 'connected', garmin: false, polar: true });
  });

  it('a Garmin whose login expired still counts as the student watch', () => {
    expect(watchesView(garmin({ is_token_valid: false }), { is_authorized: false })).toMatchObject({ garmin: true });
    expect(watchesView(garmin({ needs_reauthentication: true }), { is_authorized: false })).toMatchObject({ garmin: true });
  });

  it('both connected shows both', () => {
    expect(watchesView(garmin(), { is_authorized: true })).toEqual({ kind: 'connected', garmin: true, polar: true });
  });

  it('both states read and none connected is the invitation', () => {
    expect(watchesView(none, { is_authorized: false })).toEqual({ kind: 'none' });
  });

  it.each([
    ['the Garmin is not read yet', undefined, { is_authorized: false }],
    ['the Polar is not read yet', none, undefined],
    ['neither is read yet', undefined, undefined],
  ])('%s: unknown, never the invitation', (_name, g, p) => {
    expect(watchesView(g, p)).toEqual({ kind: 'unknown' });
  });

  it('a known connected watch wins over an unknown one', () => {
    expect(watchesView(undefined, { is_authorized: true })).toEqual({ kind: 'connected', garmin: false, polar: true });
    expect(watchesView(garmin(), undefined)).toEqual({ kind: 'connected', garmin: true, polar: false });
  });
});
