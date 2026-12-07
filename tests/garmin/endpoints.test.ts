import { apiClient } from '@/services/api/client';
import { connectGarmin, disconnectGarmin, getGarminState, syncGarminActivities } from '@/services/endpoints/garmin';

import { installFakeAdapter } from '../support/fake-adapter';

let fake: ReturnType<typeof installFakeAdapter>;
beforeEach(() => {
  fake = installFakeAdapter(apiClient);
});
afterEach(() => fake.uninstall());

const AUTH = '/devices/garmin/auth';

describe('estado da conexão (GARM-01)', () => {
  it('lê o estado sem enviar usuário', async () => {
    fake.on('GET', '/devices/garmin/credentials', {
      data: { has_credentials: true, is_token_valid: true, needs_reauthentication: false, last_successful_sync: null, token_format: 'x' },
    });

    await expect(getGarminState()).resolves.toEqual({
      has_credentials: true,
      is_token_valid: true,
      needs_reauthentication: false,
      last_successful_sync: null,
    });
    expect(fake.calls[0].params).toBeUndefined();
  });

  it('mantém o campo ausente de um servidor antigo', async () => {
    fake.on('GET', '/devices/garmin/credentials', { data: { has_credentials: false } });

    await expect(getGarminState()).resolves.not.toHaveProperty('last_successful_sync');
  });

  it('recusa uma resposta fora do formato', async () => {
    fake.on('GET', '/devices/garmin/credentials', { data: { has_credentials: 'sim' } });

    await expect(getGarminState()).rejects.toMatchObject({ kind: 'invalid_response' });
  });
});

describe('conexão (GARM-03, GARM-04)', () => {
  it('envia e-mail e senha com 60 segundos de limite e sem código', async () => {
    fake.on('POST', AUTH, { data: { status: 'success' } });

    await expect(connectGarmin({ email: 'a@b.com', password: ' s3 ' })).resolves.toBe('connected');
    expect(fake.calls[0].json).toEqual({ email: 'a@b.com', password: ' s3 ' });
    expect(fake.calls[0].timeout).toBe(60_000);
  });

  it('pede o código quando o servidor exige e o reenvia', async () => {
    fake.on('POST', AUTH, { data: { requires_mfa: true, message: 'x' } }, { data: { status: 'success' } });

    await expect(connectGarmin({ email: 'a@b.com', password: 's' })).resolves.toBe('mfa');
    await connectGarmin({ email: 'a@b.com', password: 's', mfaCode: '123456' });
    expect(fake.calls[1].json).toEqual({ email: 'a@b.com', password: 's', mfa_code: '123456' });
  });

  it('não trata como conectado uma resposta desconhecida', async () => {
    fake.on('POST', AUTH, { data: {} });

    await expect(connectGarmin({ email: 'a@b.com', password: 's' })).rejects.toMatchObject({ kind: 'invalid_response' });
  });
});

describe('desconectar e sincronizar', () => {
  it('apaga a conexão', async () => {
    fake.on('DELETE', '/devices/garmin/credentials', { data: { status: 'success' } });

    await disconnectGarmin();
    expect(fake.calls[0].method).toBe('DELETE');
  });

  it('sincroniza só a Garmin, com 120 segundos de limite', async () => {
    fake.on('POST', '/devices/sync', { data: { success: true, saved: 2, updated: 1, skipped: 0, message: 'x' } });

    await expect(syncGarminActivities()).resolves.toEqual({ success: true, saved: 2, updated: 1 });
    expect(fake.calls[0].json).toEqual({ device_type: 'Garmin' });
    expect(fake.calls[0].timeout).toBe(120_000);
  });
});
