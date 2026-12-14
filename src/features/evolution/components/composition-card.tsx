import * as WebBrowser from 'expo-web-browser';
import { ExternalLink } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BodyFigure } from '@/features/evolution/components/body-figure';
import {
  ageAt,
  compositionViews,
  MAX_AGE,
  MIN_AGE,
  musclePercentage,
  muscleSize,
  scaleFor,
  SOURCES,
  weightParts,
  type CompositionView,
  type Scale,
  type WeightPart,
} from '@/features/evolution/domain/composition';
import { figureShape, type FigureSex } from '@/features/evolution/domain/figure';
import { formatNumber } from '@/features/evolution/domain/format';
import { genderId } from '@/features/profile/domain';
import { formatBrDate } from '@/features/training/domain/dates';
import { HowToRead } from '@/components/ui/how-to-read';
import { SegmentedControl } from '@/components/ui/segmented-control';
import type { Measurement } from '@/services/endpoints/body-composition';
import type { Profile } from '@/services/endpoints/profile';
import { fonts, largeText, minTouch, type ThemeColors } from '@/theme/tokens';
import { useFontScale } from '@/theme/use-font-scale';
import { useTheme } from '@/theme/use-theme';

const VIEW_LABELS: Record<CompositionView, string> = { fat: 'Gordura', muscle: 'Músculo', water: 'Água' };

export const COMPOSITION_COPY = {
  title: 'Composição corporal',
  disclaimer:
    'Desenho ilustrativo, feito com os seus números. Não é uma imagem do seu corpo nem um diagnóstico. ' +
    'Consulte um médico antes de tomar decisões sobre a sua saúde.',
  missingProfile: 'Preencha sexo e data de nascimento no Perfil para ver as classificações.',
  otherSex: 'As faixas de gordura e músculo são publicadas para os sexos masculino e feminino.',
  outOfAge: `As faixas da balança valem para adultos, de ${MIN_AGE} a ${MAX_AGE} anos.`,
  noRange: 'O manual usado como fonte não informa os limites desta faixa.',
  howToRead:
    'O desenho fica mais largo com o IMC, a cintura e a camada de gordura acompanham a gordura corporal e os ' +
    'músculos acompanham o músculo esquelético.\n\n' +
    'O app guarda um valor para o corpo todo. Por isso os dois lados do desenho são iguais e não há valores ' +
    'separados de braços, tronco e pernas.\n\n' +
    'As faixas são da OMRON, pensadas para as balanças dela, e podem não valer para outras marcas. A bioimpedância ' +
    'é uma estimativa: compare medições feitas no mesmo horário e nas mesmas condições.',
} as const;

/** The caption names only what is drawn. */
const FAT_NOTE = 'A borda em volta do corpo é a gordura.';
const VISCERAL_NOTE = 'A mancha no abdômen é a gordura visceral, em volta dos órgãos.';

const MUSCLE_NOTE = 'As formas destacadas são os músculos';
const WATER_NOTE = 'O preenchimento sobe conforme a parte do corpo que é água.';

type CompositionCardProps = {
  measurement: Measurement;
  /** `undefined` while the profile is not known: nothing is asked of the student then. */
  profile: Profile | undefined;
};

/** The body figure of the newest bioimpedance measurement, with every number it stands for (BFIG-01). */
export function CompositionCard({ measurement: m, profile }: CompositionCardProps) {
  const { colors, spacing, radius, typography } = useTheme();
  const views = compositionViews(m);
  const [chosen, setChosen] = useState<CompositionView>('fat');
  const view = views.includes(chosen) ? chosen : views[0];

  const gender = profile ? genderId(profile.gender) : '';
  const sex: FigureSex = gender === 'M' || gender === 'F' ? gender : null;
  const age = profile ? ageAt(profile.birthdate, m.measurement_date) : null;
  const scale = (metric: Parameters<typeof scaleFor>[0], value: number) => scaleFor(metric, value, sex, age);

  const bodyFat = m.body_fat_percentage ?? null;
  const muscle = m.skeletal_muscle_percentage ?? null;
  const visceral = m.visceral_fat ?? null;
  const water = m.body_water_percentage ?? null;
  const drawnMuscle = musclePercentage(m);
  const figureNote = {
    fat: [bodyFat !== null && FAT_NOTE, visceral !== null && VISCERAL_NOTE].filter(Boolean).join(' '),
    // Without the weight a mass alone does not say how much of the body it is.
    muscle: drawnMuscle === null ? `${MUSCLE_NOTE}.` : `${MUSCLE_NOTE}: quanto mais músculo esquelético, mais largas.`,
    water: WATER_NOTE,
  }[view];
  const parts = weightParts(m);

  const figureLabel = {
    fat: [
      bodyFat !== null && `gordura corporal ${formatNumber(bodyFat)}%`,
      visceral !== null && `gordura visceral nível ${formatNumber(visceral, 0)}`,
    ],
    muscle: [
      muscle !== null && `músculo esquelético ${formatNumber(muscle)}%`,
      m.skeletal_muscle_mass != null &&
        `${muscle === null ? 'músculo esquelético ' : ''}${formatNumber(m.skeletal_muscle_mass)} kg`,
    ],
    water: [water !== null && `água corporal ${formatNumber(water)}%`],
  }[view]
    .filter(Boolean)
    .join(', ');

  let note: string | null = null;
  if (profile) {
    if (!profile.gender || !profile.birthdate) note = COMPOSITION_COPY.missingProfile;
    else if (age !== null && (age < MIN_AGE || age > MAX_AGE)) note = COMPOSITION_COPY.outOfAge;
    else if (sex === null) note = COMPOSITION_COPY.otherSex;
  }

  const others: { label: string; value: string; level?: string }[] = [];
  if (m.bmi != null) {
    const bmi = scale('bmi', m.bmi);
    others.push({ label: 'IMC', value: `${formatNumber(m.bmi)} kg/m²`, level: bmi?.labels[bmi.index] });
  }
  if (m.resting_metabolism_kcal != null) {
    others.push({ label: 'Metabolismo de repouso', value: `${formatNumber(m.resting_metabolism_kcal, 0)} kcal` });
  }
  if (m.fat_free_mass != null) {
    others.push({ label: 'Massa livre de gordura', value: `${formatNumber(m.fat_free_mass)} kg` });
  }
  if (m.muscle_mass != null) others.push({ label: 'Massa muscular', value: `${formatNumber(m.muscle_mass)} kg` });
  // The split of the weight already weighs the bone.
  if (m.bone_mass != null && !parts) others.push({ label: 'Massa óssea', value: `${formatNumber(m.bone_mass)} kg` });
  if (m.waist_circumference != null) {
    others.push({ label: 'Cintura', value: `${formatNumber(m.waist_circumference)} cm` });
  }

  const divider = { borderTopWidth: 1, borderColor: colors.border, paddingTop: spacing.md, gap: spacing.sm } as const;

  return (
    <View
      style={{
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.surface,
        borderRadius: radius.md,
        padding: spacing.md,
        gap: spacing.md,
      }}>
      <View>
        <Text accessibilityRole="header" style={[typography.heading, { color: colors.text }]}>
          {COMPOSITION_COPY.title}
        </Text>
        <Text style={[typography.caption, { color: colors.textMuted }]}>
          {`Medição de ${formatBrDate(m.measurement_date)}${m.weight != null ? `, ${formatNumber(m.weight)} kg` : ''}`}
        </Text>
      </View>

      {views.length > 1 ? (
        <SegmentedControl
          options={views.map((id) => ({ id, label: VIEW_LABELS[id] }))}
          value={view}
          onChange={setChosen}
        />
      ) : null}

      <View style={[styles.figure, { backgroundColor: colors.background, borderRadius: radius.md, padding: spacing.md }]}>
        <BodyFigure
          view={view}
          shape={figureShape(sex, m.bmi ?? null, bodyFat)}
          bodyFat={bodyFat}
          muscleSize={muscleSize(drawnMuscle, sex, age)}
          visceralFat={visceral}
          water={water}
          accessibilityLabel={`Figura do corpo: ${figureLabel}.`}
          height={320}
        />
      </View>
      <Text style={[typography.caption, { color: colors.textMuted }]}>{figureNote}</Text>

      {view === 'fat' ? (
        <>
          {bodyFat !== null ? (
            <Measure
              label="Gordura corporal"
              value={`${formatNumber(bodyFat)}%`}
              detail={m.fat_mass != null ? `${formatNumber(m.fat_mass)} kg de gordura` : undefined}
              scale={scale('fat', bodyFat)}
            />
          ) : null}
          {visceral !== null ? (
            <Measure
              label="Gordura visceral"
              value={`Nível ${formatNumber(visceral, 0)}`}
              scale={scale('visceral', visceral)}
            />
          ) : null}
        </>
      ) : null}
      {view === 'muscle' ? (
        <Measure
          label="Músculo esquelético"
          value={muscle !== null ? `${formatNumber(muscle)}%` : `${formatNumber(m.skeletal_muscle_mass ?? 0)} kg`}
          detail={
            muscle !== null && m.skeletal_muscle_mass != null
              ? `${formatNumber(m.skeletal_muscle_mass)} kg de músculo`
              : undefined
          }
          scale={muscle !== null ? scale('muscle', muscle) : null}
        />
      ) : null}
      {view === 'water' && water !== null ? (
        <Measure label="Água corporal" value={`${formatNumber(water)}%`} detail={COMPOSITION_COPY.noRange} scale={null} />
      ) : null}

      {parts ? (
        <View style={divider}>
          <Text accessibilityRole="header" style={[typography.body, styles.strong, { color: colors.text }]}>
            Do que é feito o seu peso
          </Text>
          <WeightBar parts={parts} />
        </View>
      ) : null}

      {others.length > 0 ? (
        <View style={divider}>
          <Text accessibilityRole="header" style={[typography.body, styles.strong, { color: colors.text }]}>
            Outros valores
          </Text>
          {others.map(({ label, value, level }) => (
            <View key={label} accessible style={[styles.row, { columnGap: spacing.md }]}>
              <Text style={[typography.body, { color: colors.textMuted }]}>{label}</Text>
              <Text style={[typography.body, { color: colors.text }]}>{level ? `${value} · ${level}` : value}</Text>
            </View>
          ))}
        </View>
      ) : null}

      <View style={divider}>
        {note ? <Text style={[typography.body, { color: colors.text }]}>{note}</Text> : null}
        <Text style={[typography.caption, { color: colors.textMuted }]}>{COMPOSITION_COPY.disclaimer}</Text>
        <HowToRead text={COMPOSITION_COPY.howToRead} subject="composição corporal">
          <Text accessibilityRole="header" style={[typography.body, styles.strong, { color: colors.text }]}>
            Fontes
          </Text>
          {SOURCES.map((source) => (
            <Pressable
              key={source.url}
              accessibilityRole="link"
              onPress={() => void WebBrowser.openBrowserAsync(source.url)}
              style={[styles.source, { gap: spacing.sm }]}>
              <Text style={[typography.body, styles.grow, { color: colors.link }]}>{source.label}</Text>
              <ExternalLink size={16} color={colors.link} />
            </Pressable>
          ))}
        </HowToRead>
      </View>
    </View>
  );
}

/** One number with its unit, its band written in words and, below, the bands drawn as a bar. */
function Measure({
  label,
  value,
  detail,
  scale,
}: {
  label: string;
  value: string;
  detail?: string;
  scale: Scale | null;
}) {
  const { colors, spacing, typography } = useTheme();
  // Four names do not fit side by side with a large font; the band is already written above the bar.
  const large = useFontScale() >= largeText;
  const level = scale?.labels[scale.index];

  return (
    <View
      accessible
      accessibilityLabel={[label, value, detail, level, scale && `faixa normal: ${scale.normal}`].filter(Boolean).join(', ')}
      style={{ gap: spacing.xs }}>
      <Text style={[typography.caption, { color: colors.textMuted }]}>{label}</Text>
      <View style={[styles.row, { columnGap: spacing.md }]}>
        <Text style={[typography.title, { color: colors.text }]}>{value}</Text>
        {level ? <Text style={[typography.heading, { color: colors.text }]}>{level}</Text> : null}
      </View>
      {detail ? <Text style={[typography.body, { color: colors.text }]}>{detail}</Text> : null}
      {scale ? (
        <>
          <View style={[styles.bar, { gap: 3 }]}>
            {scale.labels.map((name, i) => (
              <View key={name} style={styles.grow}>
                <View
                  style={{
                    height: i === scale.index ? 10 : 6,
                    borderRadius: 5,
                    backgroundColor: i === scale.index ? colors.text : colors.borderStrong,
                  }}
                />
                {large ? null : (
                  <Text
                    style={[
                      typography.caption,
                      styles.centered,
                      { color: i === scale.index ? colors.text : colors.textMuted },
                    ]}>
                    {name}
                  </Text>
                )}
              </View>
            ))}
          </View>
          <Text style={[typography.caption, { color: colors.textMuted }]}>{`Faixa normal: ${scale.normal}`}</Text>
        </>
      ) : null}
    </View>
  );
}

const partColor: Record<WeightPart['key'], keyof ThemeColors> = {
  fat: 'zone3',
  muscle: 'link',
  bone: 'text',
  rest: 'borderStrong',
};

/** The weight as one bar, each part named and weighed right below in the same order. */
function WeightBar({ parts }: { parts: WeightPart[] }) {
  const { colors, spacing, typography } = useTheme();

  return (
    <View style={{ gap: spacing.sm }}>
      <View
        style={[styles.bar, styles.stack, { gap: 2 }]}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants">
        {parts.map((part) => (
          <View key={part.key} style={{ flex: part.kg, backgroundColor: colors[partColor[part.key]] }} />
        ))}
      </View>
      {parts.map((part) => (
        <View key={part.key} accessible style={[styles.legend, { gap: spacing.sm }]}>
          <View style={[styles.swatch, { backgroundColor: colors[partColor[part.key]] }]} />
          <Text style={[typography.body, styles.grow, { color: colors.text }]}>{part.label}</Text>
          <Text style={[typography.body, { color: colors.text }]}>{`${formatNumber(part.kg)} kg`}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  figure: { alignItems: 'center' },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline' },
  bar: { flexDirection: 'row', alignItems: 'flex-start' },
  stack: { height: 16, borderRadius: 8, overflow: 'hidden', alignItems: 'stretch' },
  legend: { flexDirection: 'row', alignItems: 'center' },
  swatch: { width: 12, height: 12, borderRadius: 3 },
  source: { flexDirection: 'row', alignItems: 'center', minHeight: minTouch },
  grow: { flex: 1 },
  centered: { textAlign: 'center' },
  strong: { fontFamily: fonts.textSemibold },
});
