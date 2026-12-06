import path from 'path';

import { QueryClientProvider } from '@tanstack/react-query';
import { Slot } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';

import { sessionManager } from '@/features/auth/session';
import { queryClient } from '@/services/query/query-client';

/** Absolute path of the real route tree. */
export const APP_DIR = path.resolve(__dirname, '../../src/app');

export type SeedUser = { id: number; name: string | null; email: string; admin: boolean; super_admin: boolean };

export const studentUser: SeedUser = { id: 7, name: 'Maria da Silva', email: 'maria@example.com', admin: false, super_admin: false };

/** Neutral root layout: like the real one it provides the app's QueryClient, but has no guard, bootstrap or splash. */
export function NeutralRoot() {
  return (
    <QueryClientProvider client={queryClient}>
      <Slot />
    </QueryClientProvider>
  );
}

type RenderRoutesOptions = {
  /** Seeds the session manager before rendering: a signed-in user, or none (anonymous). */
  session?: SeedUser | null;
};

/**
 * Renders the REAL route files of `src/app` with a neutral root layout (`NeutralRoot`): no guard, no
 * bootstrap, no splash. Only the root layout is replaced; groups, layouts and screens are the app's
 * own. The session store is seeded directly (no storage, no network).
 */
export async function renderRoutes(initialUrl: string, { session = null }: RenderRoutesOptions = {}) {
  if (session) {
    sessionManager.store.setState(
      { status: 'authenticated', generation: 1, session: { accessToken: 'a.b.c', refreshToken: 'refresh-1', user: session }, endReason: null },
      true,
    );
  } else {
    sessionManager.store.setState({ status: 'anonymous', generation: 1, session: null, endReason: null }, true);
  }
  return renderRouter({ appDir: APP_DIR, overrides: { _layout: NeutralRoot } }, { initialUrl });
}
