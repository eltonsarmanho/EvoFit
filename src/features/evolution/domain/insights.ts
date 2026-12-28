/**
 * Plain-language highlights of the three effort charts (evolution-insights). Everything here reads what the server
 * sent: the status is never recalculated, and the thresholds below only choose words (see the spec assumptions).
 */
import { addDaysIso } from '@/features/training/domain/dates';
import type { LoadPoint, LoadStatus } from '@/services/endpoints/charts';

import { isOutdated, latestLoad, weekRange, type IntensityRow, type WeekStack } from './charts';
import { zoneName } from './copy';
import { formatDate, formatNumber } from './format';

export type InsightKind = 'achievement' | 'evolution' | 'consistency' | 'routine' | 'attention' | 'insufficient';

export const KIND_LABEL: Record<InsightKind, string> = {
  achievement: 'Conquista',
  evolution: 'Evolução',
  consistency: 'Consistência',
  routine: 'Mudança de rotina',
  attention: 'Ponto de atenção',
  insufficient: 'Informação insuficiente',
};

export type Insight = { kind: InsightKind; text: string };
/** One highlight and at most two complements (EVI-05). */
export type Insights = { headline: Insight; extra: Insight[] };

const make = (headline: Insight, extra: (Insight | null)[]): Insights => ({
  headline,
  extra: extra.filter((insight): insight is Insight => insight !== null).slice(0, 2),
});

/** A week under the window of the request, or not over yet, is incomplete and never compared (EVI-10). */
export type Week = WeekStack & { partial: 'start' | 'current' | null };

/** `today` is the day of the read: a stored copy knows nothing about the days after it. */
export function markWeeks(stacks: WeekStack[], days: number, today: string): Week[] {
  const windowStart = addDaysIso(today, -days);
  return stacks.map((stack) => ({
    ...stack,
    partial: addDaysIso(stack.date, 6) >= today ? 'current' : stack.date < windowStart ? 'start' : null,
  }));
}

export const PARTIAL_LABEL = { start: 'semana incompleta', current: 'semana em andamento' } as const;

/** Mean of the totals, or `null` without weeks. */
const mean = (weeks: Week[]) => (weeks.length === 0 ? null : weeks.reduce((sum, week) => sum + week.total, 0) / weeks.length);

/** Weeks to compare with the usual: at least this many complete ones before the last (EVI-11). */
const MIN_EARLIER_WEEKS = 3;

export type Habit = { last: Week; usual: number };

/** The last complete week against the mean of the complete ones before it; `null` while the history is short. */
export function weeklyHabit(weeks: Week[]): Habit | null {
  const complete = weeks.filter((week) => week.partial === null);
  if (complete.length <= MIN_EARLIER_WEEKS) return null;
  return { last: complete[complete.length - 1], usual: mean(complete.slice(0, -1))! };
}

/** Highest and lowest complete weeks with points; `null` with fewer than three or when they tie. */
export function extremes(weeks: Week[]): { high: string; low: string } | null {
  const complete = weeks.filter((week) => week.partial === null && week.total > 0);
  if (complete.length < 3) return null;
  const sorted = [...complete].sort((a, b) => a.total - b.total);
  const low = sorted[0];
  const high = sorted[sorted.length - 1];
  return low.total === high.total ? null : { high: high.date, low: low.date };
}

/** Complete weeks with a record, counted backwards from the last complete one. */
function streak(weeks: Week[]): number {
  const complete = weeks.filter((week) => week.partial === null);
  let count = 0;
  while (count < complete.length && complete[complete.length - 1 - count].total > 0) count += 1;
  return count;
}

const SIMILAR_WEEK = 0.15;

/** `weeks` comes from the 90 day read, marked with `markWeeks`. */
export function weeklyInsights(weeks: Week[]): Insights {
  const habit = weeklyHabit(weeks);
  const count = streak(weeks);
  const consistency: Insight | null =
    count >= 4 ? { kind: 'achievement', text: `${count} semanas seguidas com treino registrado no relógio.` } : null;
  if (habit === null) {
    return make(
      { kind: 'insufficient', text: 'Ainda não há 4 semanas completas para comparar.' },
      [consistency],
    );
  }
  const { last, usual } = habit;
  const when = `Na semana de ${weekRange(last.date)}`;
  const headline: Insight =
    usual === 0
      ? { kind: 'routine', text: `${when} você voltou a ter treino registrado.` }
      : Math.abs(last.total - usual) <= usual * SIMILAR_WEEK
        ? { kind: 'consistency', text: `${when} você fez um esforço parecido com o habitual.` }
        : { kind: 'routine', text: `${when} você fez ${last.total > usual ? 'mais' : 'menos'} esforço que o seu habitual.` };
  const complete = weeks.filter((week) => week.partial === null);
  const highest =
    complete.length >= 4 && last.total > 0 && complete.every((week) => week === last || week.total < last.total)
      ? ({ kind: 'evolution', text: 'Foi a sua semana completa de maior esforço nos últimos 90 dias.' } as const)
      : null;
  return make(headline, [highest, consistency]);
}

/**
 * The server only reads back as far as the period asked (28 days at least), so the first days of a short period
 * average a cut history. The 90 day series, cut to the last `days`, has them whole (EVI-17).
 */
export function tail(series: LoadPoint[], days: number): LoadPoint[] {
  const last = latestLoad(series);
  return last === null ? series : series.filter((point) => point.date > addDaysIso(last.date, -days));
}

const SIMILAR_TREND = 0.1;
/** The recent line averages 7 days, so both ends of the comparison need their full week of series. */
const TREND_POINTS = 14;

export type Trend = 'up' | 'down' | 'flat';

/** The recent effort of the last day against the one of 7 days before it (two weeks that do not overlap). */
export function loadTrend(series: LoadPoint[]): Trend | null {
  if (series.length < TREND_POINTS) return null;
  const sorted = [...series].sort((a, b) => a.date.localeCompare(b.date));
  const last = sorted[sorted.length - 1];
  const before = sorted.find((point) => point.date === addDaysIso(last.date, -7));
  if (!before) return null;
  const change = last.carga_aguda - before.carga_aguda;
  if (Math.abs(change) <= before.carga_aguda * SIMILAR_TREND) return 'flat';
  return change > 0 ? 'up' : 'down';
}

export const TREND_TEXT: Record<Trend, string> = {
  up: 'Comparado com 7 dias antes, seu esforço recente subiu.',
  down: 'Comparado com 7 dias antes, seu esforço recente diminuiu.',
  flat: 'Comparado com 7 dias antes, seu esforço recente ficou parecido.',
};

/** The sentence of each server status (EVI-06). */
export const RHYTHM: Record<LoadStatus, Insight> = {
  optimal: { kind: 'consistency', text: 'Seu ritmo está equilibrado.' },
  low: { kind: 'routine', text: 'Você treinou menos do que costuma.' },
  moderate: { kind: 'attention', text: 'Você treinou mais do que costuma.' },
  high: { kind: 'attention', text: 'Seu ritmo está bem acima do habitual. Converse com seu treinador.' },
  unknown: { kind: 'insufficient', text: 'Ainda não há referência para comparar o seu ritmo.' },
};

/** Weeks of the 90 day read: less than 4 weeks between the first record and today is a short history (EVI-08). */
export function isShortHistory(weeks: WeekStack[], today: string): boolean {
  return weeks.length > 0 && weeks[0].date > addDaysIso(today, -28);
}

export function loadInsights(series: LoadPoint[], weeks: WeekStack[], today: string): Insights | null {
  const last = latestLoad(series);
  if (last === null) return null;
  const short: Insight | null = isShortHistory(weeks, today)
    ? { kind: 'insufficient', text: 'Seu histórico ainda é curto, então este ritmo pode mudar bastante.' }
    : null;
  if (isOutdated(last.date, today)) {
    return make(
      { kind: 'insufficient', text: `Sem treinos recentes. Seu último registro foi em ${formatDate(last.date)}.` },
      [],
    );
  }
  const trend = loadTrend(series);
  return make(RHYTHM[last.acwr === null ? 'unknown' : last.status], [
    short,
    trend ? { kind: 'evolution', text: TREND_TEXT[trend] } : null,
  ]);
}

export const sessionsText = (count: number) => `${formatNumber(count, 0)} ${count === 1 ? 'sessão' : 'sessões'}`;

export const totalSessions = (rows: IntensityRow[]) => rows.reduce((sum, row) => sum + row.value, 0);

/** Share of the zone in the sessions, whole percentage. */
export function share(value: number, total: number): number {
  return total === 0 ? 0 : Math.round((value / total) * 100);
}

/** The most frequent zones; more than one is a tie. */
export function topZones(rows: IntensityRow[]): IntensityRow[] {
  const max = Math.max(0, ...rows.map((row) => row.value));
  return max === 0 ? [] : rows.filter((row) => row.value === max);
}

/** Sessions of the 90 days that are older than the last `days`; `null` when the two answers do not fit. */
export function earlierRows(all: IntensityRow[], recent: IntensityRow[]): IntensityRow[] | null {
  const rows = all.map((row) => ({ ...row, value: row.value - (recent.find((r) => r.zone === row.zone)?.value ?? 0) }));
  return rows.some((row) => row.value < 0) ? null : rows;
}

const MIN_SESSIONS = 3;
const MIN_COMPARED = 5;
const RELEVANT_POINTS = 15;

/** `all` is the 90 day read, used only to compare (never for the 90 day period itself). */
export function intensityInsights(rows: IntensityRow[], all: IntensityRow[] | null, days: number): Insights | null {
  const total = totalSessions(rows);
  if (total === 0) return null;
  if (total < MIN_SESSIONS) {
    return make(
      { kind: 'insufficient', text: `${sessionsText(total)} no período ainda não mostram qual intensidade é a mais comum.` },
      [],
    );
  }
  const top = topZones(rows);
  const names = top.map((row) => zoneName(row.zone).toLowerCase());
  const headline: Insight =
    top.length > 1
      ? { kind: 'routine', text: `Nenhuma intensidade predominou: ${names.join(' e ')} empataram.` }
      : {
          kind: 'consistency',
          text: `Sua intensidade mais frequente foi ${names[0]}: ${sessionsText(top[0].value)} de ${total}.`,
        };

  let change: Insight | null = null;
  const earlier = all && days < 90 ? earlierRows(all, rows) : null;
  if (earlier && total >= MIN_COMPARED && totalSessions(earlier) >= MIN_COMPARED) {
    const [row] = top;
    const now = share(row.value, total);
    const before = share(earlier.find((r) => r.zone === row.zone)?.value ?? 0, totalSessions(earlier));
    if (Math.abs(now - before) >= RELEVANT_POINTS) {
      change = {
        kind: 'routine',
        text: `Sessões em intensidade ${names[0]} eram ${before}% nos ${90 - days} dias anteriores e agora são ${now}%.`,
      };
    }
  }
  return make(headline, [change]);
}
