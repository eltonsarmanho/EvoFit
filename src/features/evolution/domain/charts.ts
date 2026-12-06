import type { Intensity, LoadPoint, LoadStatus, WeeklyLoad } from '@/services/endpoints/charts';

import { formatDate, formatNumber } from './format';

export const MAX_CHART_POINTS = 120;

const ZONE_PATTERN = /Zona ([0-5])\b/;

/** Zone number 0..5 from the server name (`"Recuperação Ativa (Zona 1)"`); anything else is `null`. */
export function zoneIndex(name: string): number | null {
  const match = ZONE_PATTERN.exec(name);
  return match ? Number(match[1]) : null;
}

/** `Zona N`; the long server name goes in the accessibility label (EVO-03). */
export function zoneLabel(name: string): string | null {
  const index = zoneIndex(name);
  return index === null ? null : `Zona ${index}`;
}

const STATUS_TEXT: Record<LoadStatus, string> = {
  optimal: 'Zona ótima',
  low: 'Subcarga',
  moderate: 'Atenção',
  high: 'Risco alto',
  unknown: 'Sem referência',
};

export function loadStatusText(status: LoadStatus): string {
  return STATUS_TEXT[status];
}

/** The point of the latest date, whatever the order received; `null` for an empty series. */
export function latestLoad(series: LoadPoint[]): LoadPoint | null {
  return series.reduce<LoadPoint | null>((latest, point) => (latest === null || point.date >= latest.date ? point : latest), null);
}

/** At most `max` points by uniform sampling, always keeping the first and the last, in order (EVO-23). */
export function downsample<T>(points: T[], max = MAX_CHART_POINTS): T[] {
  if (points.length <= max || max < 2) return points;
  const step = (points.length - 1) / (max - 1);
  return Array.from({ length: max }, (_, i) => points[Math.round(i * step)]);
}

export type IntensityRow = { zone: number; label: string; name: string; value: number };

/** Rows ordered Zona 0 to 5; unknown zones are dropped and all zeros is empty (EVO-03, edge case). */
export function intensityRows(distribution: Intensity['distribution']): IntensityRow[] {
  const rows = distribution.flatMap(({ zona, quantidade }) => {
    const zone = zoneIndex(zona);
    return zone === null ? [] : [{ zone, label: `Zona ${zone}`, name: zona, value: quantidade }];
  });
  if (rows.every((row) => row.value === 0)) return [];
  return rows.sort((a, b) => a.zone - b.zone);
}

export type WeekStack = { date: string; total: number; segments: { zone: number; label: string; value: number }[] };

const round2 = (value: number) => Math.round(value * 100) / 100;

/** One stack per week, oldest first, segments by zone with TRIMP above 0; no TRIMP at all is empty (EVO-04). */
export function weeklyStacks(data: WeeklyLoad['data']): WeekStack[] {
  const stacks = data
    .map(({ date, zones }) => {
      const byZone = new Map<number, number>();
      for (const { zona, trimp } of zones) {
        const zone = zoneIndex(zona);
        if (zone !== null) byZone.set(zone, (byZone.get(zone) ?? 0) + trimp);
      }
      const segments = [...byZone]
        .filter(([, value]) => value > 0)
        .sort(([a], [b]) => a - b)
        .map(([zone, value]) => ({ zone, label: `Zona ${zone}`, value: round2(value) }));
      return { date, total: round2(segments.reduce((sum, segment) => sum + segment.value, 0)), segments };
    })
    .sort((a, b) => a.date.localeCompare(b.date));
  return stacks.every((stack) => stack.total === 0) ? [] : stacks;
}

function range(values: number[]): { min: number; max: number } {
  return { min: Math.min(...values), max: Math.max(...values) };
}

/** Screen reader text of the load chart: period, extremes and last value of each line (EVO-07). */
export function loadSummary(series: LoadPoint[], days: number): string {
  const sorted = [...series].sort((a, b) => a.date.localeCompare(b.date));
  if (sorted.length === 0) return `Carga de treino dos últimos ${days} dias: sem dados.`;
  const last = sorted[sorted.length - 1];
  const line = (name: string, values: number[], final: number) => {
    const { min, max } = range(values);
    return `${name}: mínimo ${formatNumber(min)}, máximo ${formatNumber(max)}, último ${formatNumber(final)}.`;
  };
  return [
    `Carga de treino dos últimos ${days} dias, de ${formatDate(sorted[0].date)} a ${formatDate(last.date)}.`,
    line('Carga aguda', sorted.map((p) => p.carga_aguda), last.carga_aguda),
    line('Carga crônica', sorted.map((p) => p.carga_cronica), last.carga_cronica),
  ].join(' ');
}

const sessions = (count: number) => `${formatNumber(count, 0)} ${count === 1 ? 'sessão' : 'sessões'}`;

/** Screen reader text of the intensity chart: every zone with its sessions and the busiest zone. */
export function intensitySummary(rows: IntensityRow[], days: number): string {
  if (rows.length === 0) return `Sessões por zona nos últimos ${days} dias: sem dados.`;
  const top = rows.reduce((best, row) => (row.value > best.value ? row : best));
  const list = rows.map((row) => `${row.label}: ${sessions(row.value)}`).join('; ');
  return `Sessões por zona nos últimos ${days} dias. ${list}. Maior: ${top.label}.`;
}

/** Screen reader text of the weekly chart: period, heaviest week and last week, in TRIMP. */
export function weeklySummary(stacks: WeekStack[], days: number): string {
  if (stacks.length === 0) return `Carga por semana nos últimos ${days} dias: sem dados.`;
  const heaviest = stacks.reduce((best, stack) => (stack.total > best.total ? stack : best));
  const last = stacks[stacks.length - 1];
  const week = (stack: WeekStack) => `semana de ${formatDate(stack.date)} com ${formatNumber(stack.total)} de carga`;
  return (
    `Carga por semana nos últimos ${days} dias, de ${formatDate(stacks[0].date)} a ${formatDate(last.date)}. ` +
    `Maior: ${week(heaviest)}. Última: ${week(last)}.`
  );
}
