import { formatAge } from '@/features/training/domain/dates';
import { AppApiError } from '@/services/api/errors';
import type { GarminState } from '@/services/endpoints/garmin';

export const AUTO_SYNC_INTERVAL_MS = 60 * 60_000;

export const GARMIN_COPY = {
  title: 'Relógio Garmin',
  invite: 'Conecte para ver seus treinos aqui.',
  tapToSee: 'Toque para ver a conexão.',
  disconnected: 'Não conectado',
  connected: 'Conectado',
  expired: 'Conexão expirada. Entre de novo.',
  connectedNow: 'Relógio conectado.',
  passwordNote: 'Sua senha é usada só para conectar. Ela não fica guardada no celular nem no servidor.',
  needsInternet: 'Precisa de internet.',
  syncing: 'Sincronizando seu relógio…',
  syncFailed: 'Não foi possível sincronizar o relógio.',
  noProfile: 'Seu perfil de aluno ainda não foi criado. Fale com seu treinador.',
  stateFailed: 'Não foi possível verificar o relógio.',
  insecure: 'Para conectar, o app precisa de um endereço seguro.',
  disconnectTitle: 'Desconectar o relógio?',
  disconnectMessage: 'As atividades já sincronizadas continuam no histórico. Para voltar a sincronizar, entre de novo.',
  disconnectFailed: 'Não foi possível desconectar. Tente de novo.',
} as const;

export type Connection = 'disconnected' | 'connected' | 'expired';

/** The state shown to the student (GARM-01): a token the server cannot use reads as expired. */
export function connectionOf(state: GarminState): Connection {
  if (!state.has_credentials) return 'disconnected';
  return state.is_token_valid === false || state.needs_reauthentication === true ? 'expired' : 'connected';
}

/**
 * Whether opening the app syncs on its own (GARM-11): connected, a server that reports the last successful
 * sync, and more than an hour since both that sync and this device's last attempt.
 */
export function shouldAutoSync(state: GarminState, lastAttempt: number | null, now: number): boolean {
  return connectionOf(state) === 'connected' && syncIsDue(state.last_successful_sync, lastAttempt, now);
}

/** The one hour rule of both watches. `undefined` is a server that cannot tell, so never. */
export function syncIsDue(lastSuccess: string | null | undefined, lastAttempt: number | null, now: number): boolean {
  if (lastSuccess === undefined) return false;
  const success = lastSuccess === null ? NaN : Date.parse(lastSuccess);
  const old = (at: number | null) => at === null || Number.isNaN(at) || now - at > AUTO_SYNC_INTERVAL_MS;
  return old(success) && old(lastAttempt);
}

/** "Última sincronização há …", or null when there is none to tell (GARM-01). */
export function lastSyncText(iso: string | null | undefined, now: number): string | null {
  const at = iso ? Date.parse(iso) : NaN;
  return Number.isNaN(at) ? null : `Última sincronização há ${formatAge(now - at)}`;
}

export function newActivitiesText(count: number): string {
  if (count === 0) return 'Nenhuma atividade nova.';
  return count === 1 ? '1 atividade nova.' : `${count} atividades novas.`;
}

/** The message of a failed connection (GARM-06): by status only, never the server text. */
export function connectErrorMessage(error: unknown, withCode = false): string {
  const status = error instanceof AppApiError && error.kind === 'http' ? error.status : undefined;
  if (status === 400) {
    return withCode
      ? 'Não foi possível conectar. Confira o código, o e-mail e a senha da Garmin.'
      : 'Não foi possível conectar. Confira o e-mail e a senha da Garmin.';
  }
  if (status === 429) return 'A Garmin pediu para esperar. Tente de novo em alguns minutos.';
  return 'Não foi possível conectar agora. Tente de novo.';
}

/** The password only leaves the phone over TLS; a development build may use the local server (GARM-10). */
export function canSendPassword(apiUrl: string, development: boolean): boolean {
  return development || apiUrl.startsWith('https://');
}
