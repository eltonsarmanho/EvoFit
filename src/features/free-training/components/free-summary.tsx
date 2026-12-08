import { Text, View } from 'react-native';

import { activityLabel, effortText } from '@/features/free-training/domain';
import type { FreeRecord } from '@/services/endpoints/diary';
import { useTheme } from '@/theme/use-theme';

/** What was done in the free workout of a day of the diary (FREE-14). */
export function FreeSummary({ record, pending }: { record: FreeRecord | null; pending: boolean }) {
  const { colors, spacing, typography } = useTheme();
  if (!record) return <Text style={[typography.body, { color: colors.textMuted }]}>Nada registrado ainda.</Text>;

  const lines: [string, string][] = [
    ['Atividades', record.activities.map(activityLabel).join(', ')],
    ['Duração', `${record.duration_minutes} ${record.duration_minutes === 1 ? 'minuto' : 'minutos'}`],
    ['Esforço', effortText(record.effort)],
    ...(record.note ? [['Observação', record.note] as [string, string]] : []),
  ];

  return (
    <View style={{ gap: spacing.md }}>
      {pending ? <Text style={[typography.caption, { color: colors.warning }]}>Pendente de envio</Text> : null}
      {lines.map(([label, value]) => (
        <View key={label} accessible accessibilityLabel={`${label}: ${value}`}>
          <Text style={[typography.caption, { color: colors.textMuted }]}>{label}</Text>
          <Text style={[typography.body, { color: colors.text }]}>{value}</Text>
        </View>
      ))}
    </View>
  );
}
