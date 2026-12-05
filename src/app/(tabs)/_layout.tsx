import { Tabs } from 'expo-router';
import { Dumbbell, House } from 'lucide-react-native';

import { useTheme } from '@/theme/use-theme';

export default function TabsLayout() {
  const { colors } = useTheme();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
      }}>
      <Tabs.Screen
        name="index"
        options={{ title: 'Início', tabBarIcon: ({ color, size }) => <House color={color} size={size} /> }}
      />
      <Tabs.Screen
        name="treinos"
        options={{ title: 'Treinos', tabBarIcon: ({ color, size }) => <Dumbbell color={color} size={size} /> }}
      />
    </Tabs>
  );
}
