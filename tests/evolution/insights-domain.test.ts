import { loadSeriesSchema } from '@/services/endpoints/charts';
import type { IntensityRow, WeekStack } from '@/features/evolution/domain/charts';
import {
  earlierRows,
  extremes,
  intensityInsights,
  loadInsights,
  loadTrend,
  markWeeks,
  tail,
  weeklyHabit,
  weeklyInsights,
} from '@/features/evolution/domain/insights';
import { addDaysIso } from '@/features/training/domain/dates';

const TODAY = '2026-12-27'; // a Sunday

/** `n` days ending on `end`, the recent load given by `recent(i)`. */
const series = (n: number, recent: (i: number) => number, status = 'optimal', end = TODAY) =>
  loadSeriesSchema.parse({
    data: Array.from({ length: n }, (_, i) => ({
      date: addDaysIso(end, i - n + 1),
      trimp_diario: 0,
      carga_aguda: recent(i),
      carga_cronica: 50,
      acwr: 1,
      status,
    })),
  }).data;

/** Weeks starting on the Mondays up to the current one (21/12), oldest first. */
const stacks = (totals: number[]): WeekStack[] =>
  totals.map((total, i) => ({ date: addDaysIso('2026-12-21', -7 * (totals.length - 1 - i)), total, segments: [] }));

const rows = (counts: number[]): IntensityRow[] =>
  counts.map((value, zone) => ({ zone, value, label: `Zona ${zone}`, name: `Zona ${zone}` }));

const texts = (insights: ReturnType<typeof weeklyInsights>) => [insights.headline, ...insights.extra].map((i) => i.text);

describe('rhythm (EVI-05..08)', () => {
  it.each([
    ['optimal', 'Seu ritmo está equilibrado.', 'consistency'],
    ['low', 'Você treinou menos do que costuma.', 'routine'],
    ['moderate', 'Você treinou mais do que costuma.', 'attention'],
    ['high', 'Seu ritmo está bem acima do habitual. Converse com seu treinador.', 'attention'],
    ['unknown', 'Ainda não há referência para comparar o seu ritmo.', 'insufficient'],
  ])('says the server status %s in one sentence', (status, text, kind) => {
    expect(loadInsights(series(5, () => 50, status), [], TODAY)!.headline).toEqual({ kind, text });
  });

  it('replaces an old status by "sem treinos recentes"', () => {
    const insights = loadInsights(series(20, () => 50, 'high', '2026-12-01'), [], TODAY)!;
    expect(insights.headline.text).toBe('Sem treinos recentes. Seu último registro foi em 01/12.');
    expect(insights.extra).toEqual([]);
  });

  it('warns about a history shorter than 28 days', () => {
    const short = loadInsights(series(5, () => 50), stacks([10, 20, 30]), TODAY)!;
    expect(short.extra.map((i) => i.kind)).toEqual(['insufficient']);
    expect(loadInsights(series(5, () => 50), stacks([10, 10, 10, 10, 10]), TODAY)!.extra).toEqual([]);
  });

  it('keeps only the last days of a longer series', () => {
    expect(tail(series(40, () => 1), 7).map((p) => p.date)).toEqual(Array.from({ length: 7 }, (_, i) => addDaysIso(TODAY, i - 6)));
  });

  it('reads the trend against 7 days before, within 10% as alike', () => {
    expect(loadTrend(series(14, (i) => (i < 13 ? 100 : 111)))).toBe('up');
    expect(loadTrend(series(14, (i) => (i < 13 ? 100 : 89)))).toBe('down');
    expect(loadTrend(series(14, (i) => (i < 13 ? 100 : 110)))).toBe('flat');
    expect(loadTrend(series(13, () => 100))).toBeNull();
  });
});

describe('weeks (EVI-10, EVI-11)', () => {
  it('marks the week cut by the window and the one in progress', () => {
    // 30 days before 27/12 is 27/11, a Friday: the week of 23/11 has no Monday to Thursday.
    const weeks = markWeeks(stacks([1, 2, 3, 4, 5]), 30, TODAY);
    expect(weeks.map((w) => [w.date, w.partial])).toEqual([
      ['2026-11-23', 'start'],
      ['2026-11-30', null],
      ['2026-12-07', null],
      ['2026-12-14', null],
      ['2026-12-21', 'current'],
    ]);
  });

  it('leaves incomplete weeks out of highest, lowest and the usual', () => {
    const weeks = markWeeks(stacks([999, 100, 200, 300, 400, 1]), 36, TODAY);
    expect(weeks[0].partial).toBe('start');
    expect(extremes(weeks)).toEqual({ high: '2026-12-14', low: '2026-11-23' });
    expect(weeklyHabit(weeks)).toMatchObject({ last: { total: 400 }, usual: 200 });
  });

  it.each([
    [116, 'você fez mais esforço que o seu habitual.'],
    [84, 'você fez menos esforço que o seu habitual.'],
    [115, 'você fez um esforço parecido com o habitual.'],
  ])('compares a last complete week of %i with a usual of 100', (last, ending) => {
    const insights = weeklyInsights(markWeeks(stacks([100, 100, 100, last, 0]), 90, TODAY));
    expect(insights.headline.text).toBe(`Na semana de 14/12 a 20/12 ${ending}`);
  });

  it('claims nothing with less than 4 complete weeks', () => {
    const insights = weeklyInsights(markWeeks(stacks([100, 100, 500, 0]), 90, TODAY));
    expect(insights.headline).toEqual({ kind: 'insufficient', text: 'Ainda não há 4 semanas completas para comparar.' });
  });

  it('rewards only constancy, with at most two complements', () => {
    const insights = weeklyInsights(markWeeks(stacks([100, 100, 100, 200, 0]), 90, TODAY));
    expect(texts(insights)).toEqual([
      'Na semana de 14/12 a 20/12 você fez mais esforço que o seu habitual.',
      'Foi a sua semana completa de maior esforço nos últimos 90 dias.',
      '4 semanas seguidas com treino registrado no relógio.',
    ]);
    expect(insights.extra[1].kind).toBe('achievement');
  });
});

describe('intensity (EVI-09, EVI-16)', () => {
  it('names the most frequent zone with sessions', () => {
    expect(intensityInsights(rows([0, 0, 12, 3, 0, 0]), null, 30)!.headline.text).toBe(
      'Sua intensidade mais frequente foi leve: 12 sessões de 15.',
    );
  });

  it('says a tie is a tie and too few sessions are too few', () => {
    expect(intensityInsights(rows([0, 0, 4, 4, 0, 0]), null, 30)!.headline.text).toBe(
      'Nenhuma intensidade predominou: leve e moderada empataram.',
    );
    expect(intensityInsights(rows([0, 0, 2, 0, 0, 0]), null, 30)!.headline.kind).toBe('insufficient');
    expect(intensityInsights(rows([0, 0, 0, 0, 0, 0]), null, 30)).toBeNull();
  });

  it('compares shares with the days before, only with enough sessions on both sides', () => {
    const recent = rows([0, 0, 8, 2, 0, 0]); // 80% leve
    const all = rows([0, 0, 12, 8, 0, 0]); // before: 4 of 10, 40%
    expect(intensityInsights(recent, all, 30)!.extra[0].text).toBe(
      'Sessões em intensidade leve eram 40% nos 60 dias anteriores e agora são 80%.',
    );
    expect(intensityInsights(recent, rows([0, 0, 10, 4, 0, 0]), 30)!.extra).toEqual([]);
    expect(earlierRows(rows([0, 0, 1, 0, 0, 0]), recent)).toBeNull();
  });
});
