import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { startSession } from '@/features/auth/bootstrap';
import { useSession } from '@/features/auth/session'; // composition root: installs the interceptors on import
import { loadSettings, resetSettings } from '@/features/settings/store';
import { queryClient } from '@/services/query/query-client';
import { fontFiles } from '@/theme/fonts';

SplashScreen.preventAutoHideAsync();

/** Expo Router shows this in place of a screen that throws while rendering (HARD-04). */
export { ErrorScreen as ErrorBoundary } from '@/components/errors/error-screen';

export default function RootLayout() {
  const status = useSession((state) => state.status);
  // The text waits for its fonts, so it never shows in the system font first. A font that fails to load is not waited for.
  const [fontsLoaded, fontsError] = useFonts(fontFiles);
  const ready = status !== 'restoring' && (fontsLoaded || fontsError !== null);
  const userId = useSession((state) => (state.status === 'authenticated' ? String(state.session.user.id) : null));

  useEffect(() => {
    void startSession(); // memoized: runs once per launch even under StrictMode
  }, []);

  // The student's choices follow the session, and are read again when the app comes back (CONF-09, CONF-10).
  useEffect(() => {
    if (userId === null) {
      resetSettings();
      return undefined;
    }
    void loadSettings(userId);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void loadSettings(userId);
    });
    return () => subscription.remove();
  }, [userId]);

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
          <Stack.Screen name="compartilhar/[date]" />
          <Stack.Screen name="relogios" />
          <Stack.Screen name="avisos" />
          <Stack.Screen name="questionario" />
          <Stack.Screen name="relogio" />
          <Stack.Screen name="relogio-polar" />
          <Stack.Screen name="peso-gordura" />
          <Stack.Screen name="laboratorio-evolucao" />
        </Stack.Protected>
        <Stack.Protected guard={status === 'anonymous'} redirectTo="/">
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
      </Stack>
    </QueryClientProvider>
  );
}
