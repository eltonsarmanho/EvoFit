import {
  canSendPassword,
  connectErrorMessage,
  connectionOf,
  lastSyncText,
  newActivitiesText,
  shouldAutoSync,
} from '@/features/garmin/domain';
import { AppApiError } from '@/services/api/errors';

const NOW = Date.parse('2026-12-07T12:00:00Z');
const HOUR = 3_600_000;
const connected = { has_credentials: true, is_token_valid: true, needs_reauthentication: false };
const at = (msAgo: number) => new Date(NOW - msAgo).toISOString();

describe('estado da conexão (GARM-01)', () => {
  it.each([
    [{ has_credentials: false, is_token_valid: false }, 'disconnected'],
    [connected, 'connected'],
    [{ has_credentials: true }, 'connected'],
    [{ ...connected, needs_reauthentication: true }, 'expired'],
    [{ ...connected, is_token_valid: false }, 'expired'],
  ])('%j é %s', (state, expected) => {
    expect(connectionOf(state)).toBe(expected);
  });
});

describe('sincronização automática (GARM-11)', () => {
  const state = (last: string | null) => ({ ...connected, last_successful_sync: last });

  it('sincroniza quem nunca sincronizou e nunca tentou', () => {
    expect(shouldAutoSync(state(null), null, NOW)).toBe(true);
  });

  it('exige mais de 1 hora desde a última sincronização', () => {
    expect(shouldAutoSync(state(at(HOUR)), null, NOW)).toBe(false);
    expect(shouldAutoSync(state(at(HOUR + 1)), null, NOW)).toBe(true);
  });

  it('exige mais de 1 hora desde a última tentativa', () => {
    expect(shouldAutoSync(state(at(2 * HOUR)), NOW - HOUR, NOW)).toBe(false);
    expect(shouldAutoSync(state(at(2 * HOUR)), NOW - HOUR - 1, NOW)).toBe(true);
  });

  it('não liga num servidor que não informa a última sincronização', () => {
    expect(shouldAutoSync(connected, null, NOW)).toBe(false);
  });

  it('não sincroniza sem conexão válida', () => {
    expect(shouldAutoSync({ has_credentials: false, last_successful_sync: null }, null, NOW)).toBe(false);
    expect(shouldAutoSync({ ...state(null), needs_reauthentication: true }, null, NOW)).toBe(false);
  });
});

describe('textos', () => {
  it('conta o tempo desde a última sincronização, ou nada', () => {
    expect(lastSyncText(at(5 * 60_000), NOW)).toBe('Última sincronização há 5 min');
    expect(lastSyncText(null, NOW)).toBeNull();
    expect(lastSyncText(undefined, NOW)).toBeNull();
    expect(lastSyncText('ontem', NOW)).toBeNull();
  });

  it('diz quantas atividades chegaram (GARM-13)', () => {
    expect([0, 1, 3].map(newActivitiesText)).toEqual(['Nenhuma atividade nova.', '1 atividade nova.', '3 atividades novas.']);
  });

  it.each([
    [new AppApiError('http', { status: 400 }), 'Não foi possível conectar. Confira o e-mail e a senha da Garmin.'],
    [new AppApiError('http', { status: 429 }), 'A Garmin pediu para esperar. Tente de novo em alguns minutos.'],
    [new AppApiError('http', { status: 500 }), 'Não foi possível conectar agora. Tente de novo.'],
    [new AppApiError('network'), 'Não foi possível conectar agora. Tente de novo.'],
    [new Error('segredo'), 'Não foi possível conectar agora. Tente de novo.'],
  ])('explica a falha da conexão (GARM-06) %#', (error, expected) => {
    expect(connectErrorMessage(error)).toBe(expected);
  });

  it('só envia a senha por https fora do desenvolvimento (GARM-10)', () => {
    expect(canSendPassword('https://api.test/api', false)).toBe(true);
    expect(canSendPassword('http://192.168.0.2:8000/api', false)).toBe(false);
    expect(canSendPassword('http://192.168.0.2:8000/api', true)).toBe(true);
  });
});
