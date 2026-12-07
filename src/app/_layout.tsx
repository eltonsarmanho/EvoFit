import { QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { startSession } from '@/features/auth/bootstrap';
import { useSession } from '@/features/auth/session'; // composition root: installs the interceptors on import
import { queryClient } from '@/services/query/query-client';

SplashScreen.preventAutoHideAsync();

/** Expo Router shows this in place of a screen that throws while rendering (HARD-04). */
export { ErrorScreen as ErrorBoundary } from '@/components/errors/error-screen';

export default function RootLayout() {
  const status = useSession((state) => state.status);
  const ready = status !== 'restoring';

  useEffect(() => {
    void startSession(); // memoized: runs once per launch even under StrictMode
  }, []);

  useEffect(() => {
    if (ready) SplashScreen.hide();
  }, [ready]);

  if (!ready) return null; // the splash stays visible; no route renders, not even the login

  return (
    <QueryClientProvider client={queryClient}>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Protected guard={status === 'authenticated'} redirectTo="/login">
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="training/[date]" />
          <Stack.Screen name="relogio" />
          <Stack.Screen name="relogio-polar" />
        </Stack.Protected>
        <Stack.Protected guard={status === 'anonymous'} redirectTo="/">
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
      </Stack>
    </QueryClientProvider>
  );
}
