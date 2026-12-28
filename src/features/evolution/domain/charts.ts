import { addDaysIso } from '@/features/training/domain/dates';
import type { Intensity, LoadPoint, WeeklyLoad } from '@/services/endpoints/charts';

import { effortText, pointsNumber, pointsText, zoneTitle } from './copy';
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

/** The point of the latest date, whatever the order received; `null` for an empty series. */
export function latestLoad(series: LoadPoint[]): LoadPoint | null {
  return series.reduce<LoadPoint | null>((latest, point) => (latest === null || point.date >= latest.date ? point : latest), null);
}

/** The load series ends at the last workout: more than a week before `today`, its status is not the current rhythm. */
export function isOutdated(lastDate: string, today: string): boolean {
  return lastDate < addDaysIso(today, -7);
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

/**
 * The server leaves out a week without points: from the first returned up to the week of `until`, each missing one
 * comes back as an empty stack, so the bars never look consecutive when they are not (ECL-06).
 */
export function fillWeeks(stacks: WeekStack[], until: string): WeekStack[] {
  if (stacks.length === 0) return stacks;
  const known = new Set(stacks.map((stack) => stack.date));
  const filled = [...stacks];
  for (let date = addDaysIso(stacks[0].date, 7); date <= until; date = addDaysIso(date, 7)) {
    if (!known.has(date)) filled.push({ date, total: 0, segments: [] });
  }
  return filled.sort((a, b) => a.date.localeCompare(b.date));
}

function range(values: number[]): { min: number; max: number } {
  return { min: Math.min(...values), max: Math.max(...values) };
}

/** Screen reader text of the load chart: period, extremes and last value of each line, in points of effort (ECL-07). */
export function loadSummary(series: LoadPoint[], days: number): string {
  const sorted = [...series].sort((a, b) => a.date.localeCompare(b.date));
  if (sorted.length === 0) return `Esforço dos seus treinos nos últimos ${days} dias: sem dados.`;
  const last = sorted[sorted.length - 1];
  const line = (name: string, values: number[], final: number) => {
    const { min, max } = range(values);
    return `${name}, em pontos de esforço: mínimo ${pointsNumber(min)}, máximo ${pointsNumber(max)}, último ${pointsNumber(final)}.`;
  };
  return [
    `Esforço dos seus treinos nos últimos ${days} dias, de ${formatDate(sorted[0].date)} a ${formatDate(last.date)}.`,
    line('Últimos 7 dias', sorted.map((p) => p.carga_aguda), last.carga_aguda),
    line('Média de 4 semanas', sorted.map((p) => p.carga_cronica), last.carga_cronica),
  ].join(' ');
}

const sessions = (count: number) => `${formatNumber(count, 0)} ${count === 1 ? 'sessão' : 'sessões'}`;

/** Screen reader text of the intensity chart: every zone with its sessions and the busiest zone. */
export function intensitySummary(rows: IntensityRow[], days: number): string {
  if (rows.length === 0) return `Sessões por zona nos últimos ${days} dias: sem dados.`;
  const top = rows.reduce((best, row) => (row.value > best.value ? row : best));
  const list = rows.map((row) => `${zoneTitle(row.zone)}: ${sessions(row.value)}`).join('; ');
  const tied = rows.filter((row) => row.value === top.value).map((row) => zoneTitle(row.zone));
  const busiest = tied.length > 1 ? `Empate: ${tied.join(' e ')}` : `Maior: ${tied[0]}`;
  return `Sessões por zona nos últimos ${days} dias. ${list}. ${busiest}.`;
}

/** `23/11 a 29/11`: a week from its first day, across a month or year change (ECL-06). */
export function weekRange(isoStart: string): string {
  return `${formatDate(isoStart)} a ${formatDate(addDaysIso(isoStart, 6))}`;
}

export type WeekDetail = {
  /** `Semana de 23/11 a 29/11: 528 pontos` */
  heading: string;
  /** One line per zone with points, `Zona 3 · Moderada: 120 pontos`. */
  rows: { zone: number; text: string }[];
  /** The week contains today, so it is still receiving workouts. */
  inProgress: boolean;
  /** `Semana de 23/11: 528 pontos de esforço. Zona 3 · Moderada: 120 pontos de esforço.` */
  accessibilityLabel: string;
};

/** What the week card shows: the total, a line per zone with points, and whether the week is in progress (ECL-06, ECL-07). */
export function weekDetail(week: WeekStack, today: string): WeekDetail {
  const segments = week.segments.filter((segment) => segment.value > 0);
  return {
    heading: `Semana de ${weekRange(week.date)}: ${pointsText(week.total)}`,
    rows: segments.map((segment) => ({ zone: segment.zone, text: `${zoneTitle(segment.zone)}: ${pointsText(segment.value)}` })),
    inProgress: today >= week.date && today <= addDaysIso(week.date, 6),
    accessibilityLabel:
      `Semana de ${formatDate(week.date)}: ${effortText(week.total)}` +
      (segments.length > 0
        ? `. ${segments.map((segment) => `${zoneTitle(segment.zone)}: ${effortText(segment.value)}`).join('; ')}`
        : ''),
  };
}

/** Screen reader text of the weekly chart: period, heaviest complete week and last week, in points of effort. */
export function weeklySummary(stacks: (WeekStack & { partial?: unknown })[], days: number): string {
  if (stacks.length === 0) return `Esforço por semana nos últimos ${days} dias: sem dados.`;
  const complete = stacks.filter((stack) => !stack.partial);
  const heaviest = complete.length > 0 ? complete.reduce((best, stack) => (stack.total > best.total ? stack : best)) : null;
  const last = stacks[stacks.length - 1];
  const week = (stack: WeekStack) => `semana de ${formatDate(stack.date)}, ${effortText(stack.total)}`;
  return (
    `Esforço por semana nos últimos ${days} dias, de ${formatDate(stacks[0].date)} a ${formatDate(last.date)}. ` +
    (heaviest ? `Maior: ${week(heaviest)}. ` : '') +
    `Última: ${week(last)}.`
  );
}
