import { parseEnv } from '@/config/env';

describe('parseEnv', () => {
  it('accepts a URL and strips trailing slashes', () => {
    expect(parseEnv('http://192.168.0.10:8000/api/').apiUrl).toBe('http://192.168.0.10:8000/api');
  });

  it('rejects a missing value', () => {
    expect(() => parseEnv(undefined)).toThrow();
  });

  it('rejects a value that is not a URL', () => {
    expect(() => parseEnv('not-a-url')).toThrow();
  });
});
