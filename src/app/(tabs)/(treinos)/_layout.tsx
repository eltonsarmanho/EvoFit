import { Stack } from 'expo-router';

/**
 * The Treinos tab: the calendar and "Meus treinos" side by side, with the screens they open, in one stack so
 * `/diario` and `/treinos` keep their addresses (UXS-25).
 */
export default function TrainingsLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      {/* The first one is what the tab opens. The titles label the iOS back of the screens they open (NAV-16). The two views swap without a push. */}
      <Stack.Screen name="diario/index" options={{ title: 'Calendário', animation: 'none' }} />
      <Stack.Screen name="treinos/index" options={{ title: 'Meus treinos', animation: 'none' }} />
      <Stack.Screen name="diario/[date]" />
      <Stack.Screen name="treinos/[cycleId]/[templateId]" />
    </Stack>
  );
}
