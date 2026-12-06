import { Stack } from 'expo-router';

export default function WorkoutsLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      {/* The title labels the iOS back of the training detail (NAV-16). */}
      <Stack.Screen name="index" options={{ title: 'Treinos' }} />
      <Stack.Screen name="[cycleId]/[templateId]" />
    </Stack>
  );
}
