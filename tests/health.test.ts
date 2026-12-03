import { apiClient } from '@/services/api/client';
import { getHealth } from '@/services/endpoints/health';

describe('getHealth', () => {
  afterEach(() => jest.restoreAllMocks());

  it('uses the configured base URL', () => {
    expect(apiClient.defaults.baseURL).toBe('http://api.test/api');
  });

  it('returns the parsed health payload', async () => {
    jest.spyOn(apiClient, 'get').mockResolvedValue({ data: { status: 'healthy', service: 'api' } });
    await expect(getHealth()).resolves.toEqual({ status: 'healthy', service: 'api' });
  });

  it('rejects when the payload has an unexpected shape', async () => {
    jest.spyOn(apiClient, 'get').mockResolvedValue({ data: { ok: true } });
    await expect(getHealth()).rejects.toThrow();
  });
});
