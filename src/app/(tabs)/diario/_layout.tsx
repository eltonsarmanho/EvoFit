import { Stack } from 'expo-router';

export default function DiaryLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      {/* The title labels the iOS back of the day screen (NAV-16). */}
      <Stack.Screen name="index" options={{ title: 'Diário' }} />
      <Stack.Screen name="[date]" />
    </Stack>
  );
}
