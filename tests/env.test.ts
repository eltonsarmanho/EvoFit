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

  it('keeps the website address optional, and refuses one that is not a web address', () => {
    const api = 'http://192.168.0.10:8000/api';
    expect(parseEnv(api).webUrl).toBeUndefined();
    expect(parseEnv(api, '').webUrl).toBeUndefined();
    expect(parseEnv(api, 'https://example.com').webUrl).toBe('https://example.com');
    expect(() => parseEnv(api, 'intent://example')).toThrow();
  });
});
