import {
  loginResponseSchema,
  refreshResponseSchema,
  storedSessionSchema,
} from '@/services/session/schemas';

const user = { id: 7, name: 'Ana Souza', email: 'ana@example.com', admin: false, super_admin: false };
const jwt = 'aaa.bbb.ccc';

const loginBody = {
  access_token: jwt,
  refresh_token: 'refresh-opaque',
  token_type: 'bearer',
  expires_in: 900,
  user,
};

const stored = { accessToken: jwt, refreshToken: 'refresh-opaque', user };

function without<T extends Record<string, unknown>>(obj: T, key: string) {
  const copy: Record<string, unknown> = { ...obj };
  delete copy[key];
  return copy;
}

describe('loginResponseSchema (AUTH-11)', () => {
  it('accepts the full contract body', () => {
    expect(loginResponseSchema.parse(loginBody).user).toEqual(user);
  });

  it('accepts a null user name', () => {
    const parsed = loginResponseSchema.parse({ ...loginBody, user: { ...user, name: null } });
    expect(parsed.user.name).toBeNull();
  });

  it.each([
    ['empty access_token', { ...loginBody, access_token: '' }],
    ['missing access_token', without(loginBody, 'access_token')],
    ['empty refresh_token', { ...loginBody, refresh_token: '' }],
    ['missing refresh_token', without(loginBody, 'refresh_token')],
    ['token_type other than bearer', { ...loginBody, token_type: 'basic' }],
    ['non-integer user.id', { ...loginBody, user: { ...user, id: 1.5 } }],
    ['non-text user.email', { ...loginBody, user: { ...user, email: 42 } }],
    ['numeric user.name', { ...loginBody, user: { ...user, name: 123 } }],
    ['object user.name', { ...loginBody, user: { ...user, name: {} } }],
    ['missing user.name', { ...loginBody, user: without(user, 'name') }],
    ['non-boolean admin', { ...loginBody, user: { ...user, admin: 'yes' } }],
    ['non-boolean super_admin', { ...loginBody, user: { ...user, super_admin: 1 } }],
    ['missing user', without(loginBody, 'user')],
  ])('rejects %s', (_label, body) => {
    expect(loginResponseSchema.safeParse(body).success).toBe(false);
  });
});

describe('refreshResponseSchema (AUTH-26)', () => {
  it('returns tokens and a valid user', () => {
    const parsed = refreshResponseSchema.parse(loginBody);
    expect(parsed.access_token).toBe(jwt);
    expect(parsed.refresh_token).toBe('refresh-opaque');
    expect(parsed.user).toEqual(user);
  });

  it.each([
    ['empty access_token', { ...loginBody, access_token: '' }],
    ['missing access_token', without(loginBody, 'access_token')],
    ['empty refresh_token', { ...loginBody, refresh_token: '' }],
    ['missing refresh_token', without(loginBody, 'refresh_token')],
  ])('rejects %s', (_label, body) => {
    expect(refreshResponseSchema.safeParse(body).success).toBe(false);
  });

  it('turns an absent user into undefined without failing', () => {
    const parsed = refreshResponseSchema.parse(without(loginBody, 'user'));
    expect(parsed.user).toBeUndefined();
    expect(parsed.refresh_token).toBe('refresh-opaque');
  });

  it('turns a malformed user into undefined without failing', () => {
    const parsed = refreshResponseSchema.parse({ ...loginBody, user: { id: 'x', admin: 'maybe' } });
    expect(parsed.user).toBeUndefined();
    expect(parsed.access_token).toBe(jwt);
  });
});

describe('storedSessionSchema (AUTH-16)', () => {
  it('accepts a three-segment access token', () => {
    expect(storedSessionSchema.parse(stored)).toEqual(stored);
  });

  it.each([
    ['two segments', { ...stored, accessToken: 'aaa.bbb' }],
    ['an empty segment', { ...stored, accessToken: 'aaa..ccc' }],
    ['an empty refresh token', { ...stored, refreshToken: '' }],
    ['an invalid user', { ...stored, user: { ...user, id: 'seven' } }],
    ['a numeric user name', { ...stored, user: { ...user, name: 5 } }],
    ['a missing user name', { ...stored, user: without(user, 'name') }],
    ['a missing accessToken', without(stored, 'accessToken')],
    ['a missing refreshToken', without(stored, 'refreshToken')],
    ['a missing user', without(stored, 'user')],
  ])('rejects %s', (_label, item) => {
    expect(storedSessionSchema.safeParse(item).success).toBe(false);
  });
});
