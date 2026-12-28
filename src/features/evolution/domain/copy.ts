import { formatNumber } from './format';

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

/** The average heart rate of each zone, as a share of the maximum. */
export const ZONE_RANGES = ['menos de 50%', 'de 50% a 60%', 'de 60% a 70%', 'de 70% a 80%', 'de 80% a 90%', '90% ou mais'] as const;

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
  'No gráfico, a linha cheia é a média diária de pontos dos "Últimos 7 dias" e a linha tracejada é o seu habitual, a "Média de 4 semanas" (28 dias). A sombra abaixo da linha cheia marca dias acima do habitual, e a sombra acima dela marca dias abaixo. A comparação vai até o seu último treino, não até hoje.',
  'A frase do topo compara as duas linhas (o nome técnico é ACWR): quantas vezes o esforço recente é o seu habitual.',
  'Ritmo equilibrado: de 0,8× a 1,3×, pode seguir como planejado. Treinou menos do que costuma: menos de 0,8×, pode retomar aos poucos. Treinou mais do que costuma: acima de 1,3× e abaixo de 1,5×, evite aumentar mais por enquanto. Ritmo bem acima do habitual: 1,5× ou mais, considere aliviar. As faixas mostram a mudança no seu esforço e não preveem lesão.',
  'Bem no limite entre duas faixas, o número arredondado pode parecer da faixa ao lado.',
  'Sem treinos recentes: seu último registro tem mais de 7 dias, e o ritmo não é mostrado. Sem referência para comparar: a comparação não pôde ser calculada.',
  'Nas primeiras semanas de uso há pouco histórico, e o ritmo ainda não é confiável.',
  SEE_TRAINER,
].join('\n\n');

/** "Como ler" of the intensity block (ECL-04): the zone definition, the six ranges and names of the server. */
export const ZONE_HELP = [
  'A zona mostra o nível de esforço do coração em uma sessão de treino. Ela compara a frequência cardíaca média da sessão com a sua frequência máxima, estimada pela sua idade ou pelos picos dos seus treinos, e cada sessão conta uma vez.',
  ZONE_RANGES.map((range, zone) => `${zoneTitle(zone)}: ${range}`).join('\n'),
  WATCH_ONLY,
].join('\n\n');

/** "Como ler" of the weekly block (ECL-03). */
export const WEEK_HELP = [
  'Cada barra é uma semana, a partir da data indicada. A altura é o total de pontos de esforço da semana.',
  'As cores dividem os pontos pelo nível de esforço do coração (a zona). Toque numa barra para ver os valores da semana.',
  'A primeira e a última semana do período podem ter menos dias, e a semana em andamento ainda vai receber treinos. Elas têm contorno tracejado e ficam fora da comparação.',
  'A linha tracejada é o seu habitual: a média das semanas completas dos últimos 90 dias, sem contar a mais recente.',
].join('\n\n');
