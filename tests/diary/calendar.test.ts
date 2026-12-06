import { buildMonthGrid, canGo, longDate, monthLabel, shiftMonth } from '@/features/diary/domain/calendar';

const days = (weeks: (number | null)[][]) => weeks.flat().filter((cell) => cell !== null);

describe('DIARY-01: buildMonthGrid', () => {
  it('lays December 2026 (starts on Tuesday) in Sunday-to-Saturday weeks with null padding', () => {
    const weeks = buildMonthGrid(2026, 12);
    expect(weeks).toHaveLength(5);
    expect(weeks[0]).toEqual([null, null, 1, 2, 3, 4, 5]);
    expect(weeks[4]).toEqual([27, 28, 29, 30, 31, null, null]);
    weeks.forEach((week) => expect(week).toHaveLength(7));
  });

  it.each([
    ['28 days (Feb 2026)', 2026, 2, 28],
    ['29 days (leap Feb 2028)', 2028, 2, 29],
    ['30 days (Apr 2026)', 2026, 4, 30],
    ['31 days (Dec 2026)', 2026, 12, 31],
  ])('has exactly the days of a %s month', (_name, year, month, count) => {
    expect(days(buildMonthGrid(year, month))).toEqual(Array.from({ length: count }, (_, i) => i + 1));
  });

  it('starts on Sunday with no leading nulls and a 4-week February', () => {
    const weeks = buildMonthGrid(2026, 2);
    expect(weeks).toHaveLength(4);
    expect(weeks[0][0]).toBe(1);
    expect(weeks[3][6]).toBe(28);
  });

  it('adds a sixth week when 31 days start on Saturday', () => {
    const weeks = buildMonthGrid(2025, 11);
    expect(weeks).toHaveLength(6);
    expect(weeks[0]).toEqual([null, null, null, null, null, null, 1]);
  });
});

describe('DIARY-02: monthLabel', () => {
  it('writes the month and the year in full', () => {
    expect(monthLabel(2026, 12)).toBe('Dezembro de 2026');
  });

  it('has the 12 Portuguese names', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((month) => monthLabel(2026, month))).toEqual([
      'Janeiro de 2026',
      'Fevereiro de 2026',
      'Março de 2026',
      'Abril de 2026',
      'Maio de 2026',
      'Junho de 2026',
      'Julho de 2026',
      'Agosto de 2026',
      'Setembro de 2026',
      'Outubro de 2026',
      'Novembro de 2026',
      'Dezembro de 2026',
    ]);
  });
});

describe('DIARY-02: shiftMonth', () => {
  it('turns the year from December to January and back', () => {
    expect(shiftMonth({ year: 2026, month: 12 }, 1)).toEqual({ year: 2027, month: 1 });
    expect(shiftMonth({ year: 2026, month: 1 }, -1)).toEqual({ year: 2025, month: 12 });
  });

  it('moves inside the year', () => {
    expect(shiftMonth({ year: 2026, month: 6 }, 1)).toEqual({ year: 2026, month: 7 });
    expect(shiftMonth({ year: 2026, month: 6 }, -1)).toEqual({ year: 2026, month: 5 });
  });
});

describe('DIARY-03: canGo', () => {
  const today = { year: 2026, month: 12 };

  it('blocks the 25th month before and frees the 24th', () => {
    const month24Before = { year: 2024, month: 12 };
    const month23Before = { year: 2025, month: 1 };
    expect(canGo(month23Before, -1, today)).toBe(true);
    expect(canGo(month24Before, -1, today)).toBe(false);
  });

  it('blocks the 13th month after and frees the 12th', () => {
    const month11After = { year: 2027, month: 11 };
    const month12After = { year: 2027, month: 12 };
    expect(canGo(month11After, 1, today)).toBe(true);
    expect(canGo(month12After, 1, today)).toBe(false);
  });

  it('allows both directions from the current month', () => {
    expect(canGo(today, -1, today)).toBe(true);
    expect(canGo(today, 1, today)).toBe(true);
  });
});

describe('DIARY-09, DIARY-15: longDate', () => {
  it('writes the weekday, day, month and year in Portuguese', () => {
    expect(longDate('2026-12-04')).toBe('sexta-feira, 4 de dezembro de 2026');
    expect(longDate('2026-03-01')).toBe('domingo, 1 de março de 2026');
  });
});
