import type { LoadStatus } from '@/services/endpoints/charts';
import type { ThemeColors } from '@/theme/tokens';

import { formatDate, formatNumber } from './format';

export type StatusIcon = 'check' | 'down' | 'up' | 'alert' | 'help' | 'pause';

export type StatusCopy = {
  title: string;
  message: string;
  icon: StatusIcon;
  /** Theme token of the icon and the accent; the status is always written too, never only a color (ECL-02). */
  color: keyof ThemeColors;
};

const STATUS: Record<LoadStatus, StatusCopy> = {
  optimal: {
    title: 'Ritmo equilibrado',
    message: 'Seu esforço recente está de acordo com o que você vem treinando.',
    icon: 'check',
    color: 'success',
  },
  low: {
    title: 'Abaixo do seu ritmo',
    message: 'Você treinou menos que o habitual. Pode retomar aos poucos.',
    icon: 'down',
    color: 'warning',
  },
  moderate: {
    title: 'Esforço subindo',
    message:
      'Seu esforço recente passou um pouco do habitual. Evite aumentar mais por enquanto.',
    icon: 'up',
    color: 'warning',
  },
  high: {
    title: 'Esforço muito acima do habitual',
    message:
      'Aumentos bruscos de esforço podem aumentar a chance de lesão e de cansaço excessivo. Considere aliviar e fale com seu treinador.',
    icon: 'alert',
    color: 'danger',
  },
  unknown: {
    title: 'Ainda sem referência',
    message: 'São necessárias algumas semanas de treino para comparar.',
    icon: 'help',
    color: 'textMuted',
  },
};

/** Title, sentence, icon and color token of the load status, in plain words (ECL-02). */
export function statusCopy(status: LoadStatus): StatusCopy {
  return STATUS[status];
}

/** Shown in place of the server status when the last record is too old to say anything about today (ECL-02). */
export function noRecentCopy(lastDate: string): StatusCopy {
  return {
    title: 'Sem treinos recentes',
    message: `Seu último registro foi em ${formatDate(lastDate)}. O ritmo volta a ser calculado quando você treinar de novo.`,
    icon: 'pause',
    color: 'textMuted',
  };
}

/** `1,46× o seu habitual`, two decimals so it agrees with the status limits; `null` when the server has no ratio, so the line is left out (ECL-02). */
export function ratioText(ratio: number | null | undefined): string | null {
  return ratio === null || ratio === undefined
    ? null
    : `${formatNumber(ratio, 2)}× o seu habitual`;
}

const ZONE_NAMES = [
  'Repouso',
  'Muito leve',
  'Leve',
  'Moderada',
  'Forte',
  'Máxima',
] as const;

/** `Moderada` for zone 3 (ECL-04). */
export function zoneName(index: number): string {
  return ZONE_NAMES[index];
}

/** `Zona 3 · Moderada` (ECL-04). */
export function zoneTitle(index: number): string {
  return `Zona ${index} · ${zoneName(index)}`;
}

/** Points of effort (the server's TRIMP) without the unit: whole numbers, one decimal only below 10 (ECL-06). */
export function pointsNumber(value: number): string {
  return formatNumber(value, value >= 10 || Number.isInteger(value) ? 0 : 1);
}

/** `528 pontos`, `1 ponto`. */
export function pointsText(value: number): string {
  const text = pointsNumber(value);
  return `${text} ${text === '1' ? 'ponto' : 'pontos'}`;
}

/** `528 pontos de esforço`: the unit written in full, for the screen reader (ECL-07). */
export function effortText(value: number): string {
  return `${pointsText(value)} de esforço`;
}

const SEE_TRAINER =
  'É uma orientação geral, não um diagnóstico. Em caso de dúvida, fale com seu treinador.';

const WATCH_ONLY =
  'Só contam atividades do relógio com frequência cardíaca. Treinos de musculação registrados no app não entram.';

/** "Como ler" of the load block (ECL-03): effort and points, what the two lines compare and up to when, the ranges. */
export const LOAD_HELP = [
  'O esforço de um treino é um número de pontos que combina quanto tempo você treinou com o quanto o seu coração trabalhou (o nome técnico é TRIMP).',
  WATCH_ONLY,
  '"Últimos 7 dias" é a média diária de pontos de esforço de uma semana. "Média de 4 semanas" é a média diária de 28 dias: o seu ritmo habitual. A comparação vai até o seu último treino, não até hoje.',
  'O status compara as duas linhas (o nome técnico é ACWR): quantas vezes o esforço recente é o seu habitual.',
  'Ritmo equilibrado: de 0,8× a 1,3×, pode seguir como planejado. Abaixo do seu ritmo: menos de 0,8×, treinou menos que o habitual, pode retomar aos poucos. Esforço subindo: acima de 1,3× e abaixo de 1,5×, evite aumentar mais por enquanto. Esforço muito acima do habitual: 1,5× ou mais, aumentos bruscos podem aumentar a chance de lesão e de cansaço excessivo, considere aliviar.',
  'Bem no limite entre duas faixas, o número arredondado pode parecer da faixa ao lado.',
  'Sem treinos recentes: seu último registro tem mais de 7 dias, e o ritmo não é mostrado. Ainda sem referência: a comparação não pôde ser calculada.',
  'Nas primeiras semanas de uso há pouco histórico, e o ritmo ainda não é confiável.',
  SEE_TRAINER,
].join('\n\n');

/** "Como ler" of the intensity block (ECL-04): the zone definition, the six ranges and names of the server. */
export const ZONE_HELP = [
  'A zona mostra o nível de esforço do coração em uma sessão de treino. Ela compara a frequência cardíaca média da sessão com a frequência máxima da própria sessão, e cada sessão conta uma vez.',
  'Entre parênteses está o nome técnico de cada zona.',
  [
    `${zoneTitle(0)}: menos de 50% (Repouso ou Aquecimento leve)`,
    `${zoneTitle(1)}: de 50% a 60% (Recuperação Ativa)`,
    `${zoneTitle(2)}: de 60% a 70% (Aeróbico Leve)`,
    `${zoneTitle(3)}: de 70% a 80% (Aeróbico Moderado)`,
    `${zoneTitle(4)}: de 80% a 90% (Limiar Anaeróbico)`,
    `${zoneTitle(5)}: 90% ou mais (Alta Intensidade / VO2 Máx.)`,
  ].join('\n'),
  'Um treino leve e de ritmo constante pode aparecer numa zona alta, porque a comparação é com o pico do próprio treino, não com o seu máximo.',
  WATCH_ONLY,
].join('\n\n');

/** "Como ler" of the weekly block (ECL-03). */
export const WEEK_HELP = [
  'Cada barra é uma semana, a partir da data indicada. A altura é o total de pontos de esforço da semana.',
  'As cores dividem os pontos pelo nível de esforço do coração (a zona). Toque numa barra para ver os valores da semana.',
  'A primeira e a última semana do período podem ter menos dias, e a semana em andamento ainda vai receber treinos.',
].join('\n\n');
