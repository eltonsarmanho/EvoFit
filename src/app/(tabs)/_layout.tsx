import { Tabs } from 'expo-router';
import { CalendarDays, CircleUser, Dumbbell, House, TrendingUp } from 'lucide-react-native';

import { useGarminAutoSync } from '@/features/garmin/use-garmin-auto-sync';
import { usePolarAutoSync } from '@/features/profile/use-polar-auto-sync';
import { useOfflineAnnouncement } from '@/features/training/use-offline-announcement';
import { useTrainingSync } from '@/features/training/use-training-sync';
import { fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

export default function TabsLayout() {
  const { colors } = useTheme();
  useTrainingSync();
  useOfflineAnnouncement();
  useGarminAutoSync();
  usePolarAutoSync();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.link,
        tabBarLabelStyle: { fontFamily: fonts.textMedium },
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
      <Tabs.Screen
        name="diario"
        options={{ title: 'Diário', tabBarIcon: ({ color, size }) => <CalendarDays color={color} size={size} /> }}
      />
      <Tabs.Screen
        name="evolucao"
        options={{ title: 'Evolução', tabBarIcon: ({ color, size }) => <TrendingUp color={color} size={size} /> }}
      />
      <Tabs.Screen
        name="perfil"
        options={{ title: 'Perfil', tabBarIcon: ({ color, size }) => <CircleUser color={color} size={size} /> }}
      />
    </Tabs>
  );
}
