import {
  downsample,
  fillWeeks,
  intensityRows,
  intensitySummary,
  latestLoad,
  loadSummary,
  weeklyStacks,
  weeklySummary,
  zoneIndex,
  zoneLabel,
} from '@/features/evolution/domain/charts';
import { statusCopy } from '@/features/evolution/domain/copy';
import { formatDate, formatNumber } from '@/features/evolution/domain/format';
import type { LoadPoint } from '@/services/endpoints/charts';

const ZONE_NAMES = [
  'Repouso ou Aquecimento leve (Zona 0)',
  'Recuperação Ativa (Zona 1)',
  'Aeróbico Leve (Zona 2)',
  'Aeróbico Moderado (Zona 3)',
  'Limiar Anaeróbico (Zona 4)',
  'Alta Intensidade / VO2 Máx. (Zona 5)',
];

const point = (date: string, aguda: number, cronica: number, acwr: number | null = 1): LoadPoint => ({
  date,
  trimp_diario: 0,
  carga_aguda: aguda,
  carga_cronica: cronica,
  acwr,
  status: 'optimal',
});

describe('zones (EVO-03)', () => {
  it.each(ZONE_NAMES.map((name, index) => [name, index]))('%s is zone %i', (name, index) => {
    expect(zoneIndex(name)).toBe(index);
    expect(zoneLabel(name)).toBe(`Zona ${index}`);
  });

  it.each(['Zona 6', 'Zona', '', 'Outra coisa'])('"%s" is not a zone', (name) => {
    expect(zoneIndex(name)).toBeNull();
    expect(zoneLabel(name)).toBeNull();
  });
});

describe('status title (EVO-02, ECL-02)', () => {
  it.each([
    ['optimal', 'Ritmo equilibrado'],
    ['low', 'Abaixo do seu ritmo'],
    ['moderate', 'Esforço subindo'],
    ['high', 'Esforço muito acima do habitual'],
    ['unknown', 'Ainda sem referência'],
  ] as const)('%s reads "%s"', (status, text) => {
    expect(statusCopy(status).title).toBe(text);
  });
});

describe('latestLoad', () => {
  it('is the point of the latest date whatever the order', () => {
    const series = [point('2026-12-03', 3, 3), point('2026-12-05', 5, 5), point('2026-12-01', 1, 1)];
    expect(latestLoad(series)?.date).toBe('2026-12-05');
  });

  it('is null for an empty series', () => {
    expect(latestLoad([])).toBeNull();
  });
});

describe('downsample (EVO-23)', () => {
  const range = (n: number) => Array.from({ length: n }, (_, i) => i);

  it('keeps 0, 1 and 120 points as they are', () => {
    expect(downsample([])).toEqual([]);
    expect(downsample([7])).toEqual([7]);
    expect(downsample(range(120))).toEqual(range(120));
  });

  it.each([121, 500])('reduces %i points to 120 keeping first, last and order', (n) => {
    const out = downsample(range(n));
    expect(out).toHaveLength(120);
    expect(out[0]).toBe(0);
    expect(out[119]).toBe(n - 1);
    expect(out).toEqual([...out].sort((a, b) => a - b));
    expect(new Set(out).size).toBe(120);
  });
});

describe('intensityRows (EVO-03)', () => {
  it('orders Zona 0 to 5 whatever the order received', () => {
    const rows = intensityRows([
      { zona: ZONE_NAMES[3], quantidade: 2 },
      { zona: ZONE_NAMES[0], quantidade: 1 },
      { zona: ZONE_NAMES[5], quantidade: 4 },
    ]);
    expect(rows.map((row) => [row.label, row.value])).toEqual([
      ['Zona 0', 1],
      ['Zona 3', 2],
      ['Zona 5', 4],
    ]);
    expect(rows[0].name).toBe(ZONE_NAMES[0]);
  });

  it('ignores an unknown zone', () => {
    const rows = intensityRows([
      { zona: 'Mistério', quantidade: 9 },
      { zona: ZONE_NAMES[1], quantidade: 3 },
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ zone: 1, value: 3 });
  });

  it('is empty when every quantity is 0, and for an empty list', () => {
    expect(intensityRows(ZONE_NAMES.map((zona) => ({ zona, quantidade: 0 })))).toEqual([]);
    expect(intensityRows([])).toEqual([]);
  });
});

describe('weeklyStacks (EVO-04)', () => {
  it('sums by week, orders weeks oldest first and segments by zone', () => {
    const stacks = weeklyStacks([
      { date: '2026-12-07', zones: [{ zona: ZONE_NAMES[2], trimp: 10.5 }, { zona: ZONE_NAMES[1], trimp: 4.25 }] },
      { date: '2026-11-30', zones: [{ zona: ZONE_NAMES[0], trimp: 0 }, { zona: ZONE_NAMES[4], trimp: 30 }] },
    ]);
    expect(stacks.map((stack) => stack.date)).toEqual(['2026-11-30', '2026-12-07']);
    expect(stacks[0]).toEqual({ date: '2026-11-30', total: 30, segments: [{ zone: 4, label: 'Zona 4', value: 30 }] });
    expect(stacks[1].total).toBe(14.75);
    expect(stacks[1].segments.map((segment) => segment.label)).toEqual(['Zona 1', 'Zona 2']);
  });

  it('adds the same zone repeated in a week and ignores unknown zones', () => {
    const [stack] = weeklyStacks([
      { date: '2026-12-07', zones: [{ zona: ZONE_NAMES[2], trimp: 1 }, { zona: ZONE_NAMES[2], trimp: 2 }, { zona: 'x', trimp: 50 }] },
    ]);
    expect(stack.total).toBe(3);
    expect(stack.segments).toEqual([{ zone: 2, label: 'Zona 2', value: 3 }]);
  });

  it('rounds the total of the week, so 0,1 + 0,2 reads 0,3', () => {
    const [stack] = weeklyStacks([{ date: '2026-12-07', zones: [{ zona: ZONE_NAMES[1], trimp: 0.1 }, { zona: ZONE_NAMES[2], trimp: 0.2 }] }]);
    expect(stack.total).toBe(0.3);
  });

  it('is empty without data or without any TRIMP', () => {
    expect(weeklyStacks([])).toEqual([]);
    expect(weeklyStacks([{ date: '2026-12-07', zones: [{ zona: ZONE_NAMES[2], trimp: 0 }] }])).toEqual([]);
  });
});

describe('fillWeeks (ECL-06)', () => {
  const week = (date: string) => ({ date, total: 5, segments: [{ zone: 2, label: 'Zona 2', value: 5 }] });
  const dates = (stacks: { date: string; total: number }[]) => stacks.map(({ date, total }) => [date, total]);

  it('adds the missing weeks as empty ones, up to the week of the given day', () => {
    expect(dates(fillWeeks([week('2026-11-09'), week('2026-11-23')], '2026-12-02'))).toEqual([
      ['2026-11-09', 5],
      ['2026-11-16', 0],
      ['2026-11-23', 5],
      ['2026-11-30', 0],
    ]);
  });

  it('a Sunday still belongs to its week, a Monday starts the next one', () => {
    expect(fillWeeks([week('2026-11-23')], '2026-11-29').map((s) => s.date)).toEqual(['2026-11-23']);
    expect(fillWeeks([week('2026-11-23')], '2026-11-30').map((s) => s.date)).toEqual(['2026-11-23', '2026-11-30']);
  });

  it('keeps an empty block empty and never drops a week returned after the day', () => {
    expect(fillWeeks([], '2026-12-02')).toEqual([]);
    expect(fillWeeks([week('2026-12-07')], '2026-12-02').map((s) => s.date)).toEqual(['2026-12-07']);
  });
});

describe('formatNumber / formatDate (pt-BR)', () => {
  it.each([
    [72.5, 1, '72,5'],
    [72, 1, '72,0'],
    [1234.56, 1, '1.234,6'],
    [1234567, 0, '1.234.567'],
    [-2, 1, '−2,0'],
    [-0.04, 1, '0,0'],
    [0, 1, '0,0'],
  ])('%d with %d digits is %s', (value, digits, text) => {
    expect(formatNumber(value, digits)).toBe(text);
  });

  it('formats a date without a timezone shift', () => {
    expect(formatDate('2026-12-01')).toBe('01/12');
  });
});

describe('accessibility summaries (EVO-07)', () => {
  it('loadSummary gives the period, extremes and last value of both lines in pt-BR', () => {
    const text = loadSummary([point('2026-12-05', 8, 5.5), point('2026-12-01', 2.5, 4), point('2026-12-03', 12.25, 5)], 30);
    expect(text).toBe(
      'Esforço dos seus treinos nos últimos 30 dias, de 01/12 a 05/12. ' +
        'Últimos 7 dias, em pontos de esforço: mínimo 2,5, máximo 12, último 8. ' +
        'Média de 4 semanas, em pontos de esforço: mínimo 4, máximo 5,5, último 5,5.',
    );
  });

  it('loadSummary of an empty series says there is no data', () => {
    expect(loadSummary([], 7)).toBe('Esforço dos seus treinos nos últimos 7 dias: sem dados.');
  });

  it('intensitySummary lists every zone, singular and plural, and the busiest one', () => {
    const rows = intensityRows([
      { zona: ZONE_NAMES[1], quantidade: 1 },
      { zona: ZONE_NAMES[2], quantidade: 5 },
    ]);
    expect(intensitySummary(rows, 90)).toBe(
      'Sessões por zona nos últimos 90 dias. Zona 1 · Muito leve: 1 sessão; Zona 2 · Leve: 5 sessões. Maior: Zona 2 · Leve.',
    );
    expect(intensitySummary([], 90)).toBe('Sessões por zona nos últimos 90 dias: sem dados.');
  });

  it('weeklySummary gives the period, heaviest and last week in pt-BR', () => {
    const stacks = weeklyStacks([
      { date: '2026-11-30', zones: [{ zona: ZONE_NAMES[2], trimp: 120.56 }] },
      { date: '2026-12-07', zones: [{ zona: ZONE_NAMES[2], trimp: 80 }] },
    ]);
    expect(weeklySummary(stacks, 30)).toBe(
      'Esforço por semana nos últimos 30 dias, de 30/11 a 07/12. ' +
        'Maior: semana de 30/11, 121 pontos de esforço. Última: semana de 07/12, 80 pontos de esforço.',
    );
    expect(weeklySummary([], 30)).toBe('Esforço por semana nos últimos 30 dias: sem dados.');
  });
});
