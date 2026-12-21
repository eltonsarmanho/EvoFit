import { connectionOf } from '@/features/garmin/domain';
import type { GarminState } from '@/services/endpoints/garmin';
import type { PolarState } from '@/services/endpoints/polar';

export type WatchesView =
  /** A state is still unknown and no known watch is connected: neither the cards nor the invitation (WATCH-03). */
  | { kind: 'unknown' }
  /** Both states were read and no watch is connected (WATCH-02). */
  | { kind: 'none' }
  | { kind: 'connected'; garmin: boolean; polar: boolean };

/**
 * What the Início shows about the watches. A Garmin counts as connected while the server keeps its login, even
 * expired, because the student still has that watch and must enter again. The state is only what the server said.
 */
export function watchesView(garmin: GarminState | undefined, polar: PolarState | undefined): WatchesView {
  const hasGarmin = garmin !== undefined && connectionOf(garmin) !== 'disconnected';
  const hasPolar = polar?.is_authorized === true;
  if (hasGarmin || hasPolar) return { kind: 'connected', garmin: hasGarmin, polar: hasPolar };
  return garmin === undefined || polar === undefined ? { kind: 'unknown' } : { kind: 'none' };
}

/** The state of the watch in a few words, empty while it is unknown (UXS-34). */
export function watchStateText(view: WatchesView, garmin: GarminState | undefined): string {
  if (view.kind === 'unknown') return '';
  if (view.kind === 'none') return 'Nenhum conectado';
  if (view.garmin && view.polar) return 'Garmin e Polar conectados';
  if (view.polar) return 'Polar conectado';
  return garmin && connectionOf(garmin) === 'expired' ? 'Entre de novo no Garmin' : 'Garmin conectado';
}
