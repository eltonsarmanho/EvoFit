import NetInfo from '@react-native-community/netinfo';
import { AppState } from 'react-native';
import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';

import type { Outbox } from '@/features/training/outbox/engine';

type Reading = { isConnected: boolean | null; isInternetReachable?: boolean | null };

/** Online means connected and not known to lack internet; `null` reachability is still online (TRAIN-35). */
export function isOnlineState(reading: Reading): boolean {
  return reading.isConnected === true && reading.isInternetReachable !== false;
}

// Optimistic until NetInfo answers (it reports the current state as soon as it is subscribed): a wrong
// guess only costs one failed request that is retried, never a lost record.
const connectivity = createStore<{ online: boolean }>(() => ({ online: true }));

/** Plain read for non-React code (the outbox engine). */
export function isOnline(): boolean {
  return connectivity.getState().online;
}

/** Reactive read for the offline banner and screens. */
export function useIsOnline(): boolean {
  return useStore(connectivity, (state) => state.online);
}

/**
 * Keeps the connection state current and wakes the outbox when the connection returns and when
 * the app returns to the foreground, restarting the wait between tries (TRAIN-28). Returns the
 * function that cancels both subscriptions.
 */
export function startConnectivity(outbox: Pick<Outbox, 'kick'>): () => void {
  const unsubscribeNet = NetInfo.addEventListener((reading) => {
    const wasOnline = connectivity.getState().online;
    const nowOnline = isOnlineState(reading);
    connectivity.setState({ online: nowOnline });
    if (nowOnline && !wasOnline) outbox.kick({ resetWait: true });
  });

  let appState = AppState.currentState;
  const appStateSubscription = AppState.addEventListener('change', (next) => {
    const returned = next === 'active' && appState !== 'active';
    appState = next;
    if (returned) outbox.kick({ resetWait: true });
  });

  let cancelled = false;
  return () => {
    if (cancelled) return;
    cancelled = true;
    unsubscribeNet();
    appStateSubscription.remove();
  };
}
