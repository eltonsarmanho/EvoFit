import type { DayRow } from '@/features/diary/use-day-detail';
import { dayShare, isDayConcluded, type DayShareInput } from '@/features/share/domain/day-share';

function row(id: number, category: string | null, text: string | null, sets: number | null = 3, last: string | null = null): DayRow {
  const exercise = { id, category, last_session_weight: last } as DayRow['exercise'];
  return { exercise, load: text === null ? { kind: 'none' } : { kind: 'registered', text, sets } };
}

// 2026-12-16 is a Wednesday: its week starts on Sunday, 2026-12-13.
const input: DayShareInput = {
  date: '2026-12-16',
  studentName: 'Marina Souza',
  trainingName: 'Peito e tríceps',
  rows: [row(1, 'Peito', '40kg'), row(2, 'Tríceps', '25kg')],
  completed: false,
  doneDates: new Set(['2026-12-12', '2026-12-14', '2026-12-16', '2026-12-18']),
  weekKnown: true,
  watch: null,
};

function data(changes: Partial<DayShareInput> = {}) {
  const share = dayShare({ ...input, ...changes });
  if (share.status !== 'ready') throw new Error(share.status);
  return share.data;
}

describe('SHARE-01, SHARE-09: what can be shared', () => {
  it('is ready with every exercise concluded', () => {
    expect(data({ doneDates: null })).toMatchObject({ exerciseCount: 2, trainingName: 'Peito e tríceps' });
  });

  it('accepts the conclusion of the server or of this device', () => {
    const rows = [row(1, 'Peito', '40kg'), row(2, 'Peito', null)];

    expect(dayShare({ ...input, rows, completed: true, doneDates: null }).status).toBe('ready');
    expect(dayShare({ ...input, rows }).status).toBe('ready');
  });

  it('is partial with an exercise missing and none with nothing done', () => {
    const open = { completed: false, doneDates: null };

    expect(dayShare({ ...input, ...open, rows: [row(1, 'Peito', '40kg'), row(2, 'Peito', null)] }).status).toBe('partial');
    expect(dayShare({ ...input, ...open, rows: [row(1, 'Peito', null)] }).status).toBe('none');
    expect(dayShare({ ...input, ...open, rows: [] }).status).toBe('none');
  });

  it('SHARE-02: is ready with no set ticked', () => {
    expect(data({ rows: [row(1, 'Peito', '40kg', 0)] }).setCount).toBeNull();
  });
});

describe('the numbers', () => {
  it('adds the sets only when every exercise has one ticked', () => {
    expect(data().setCount).toBe(6);
    expect(data({ rows: [row(1, 'Peito', '40kg', 4), row(2, 'Peito', '10kg', 0)] }).setCount).toBeNull();
    expect(data({ rows: [row(1, 'Peito', '40kg', 4), row(2, 'Peito', '10kg', null)] }).setCount).toBeNull();
  });

  it('counts a load that went up, never an equal, lower or bodyweight one', () => {
    const rows = [
      row(1, null, '42,5kg', 3, '40kg'),
      row(2, null, '10-20-30kg', 3, '25kg'),
      row(3, null, '40kg', 3, '40kg'),
      row(4, null, '30kg', 3, '35kg'),
      row(5, null, 'Peso corporal', 3, '20kg'),
      row(6, null, '20kg', 3, ''),
    ];

    expect(data({ rows }).loadIncreases).toBe(2);
    expect(data().loadIncreases).toBeNull();
  });

  it('keeps each muscle once and leaves out the kinds of exercise', () => {
    const rows = [row(1, 'Peito', '1'), row(2, ' Peito ', '1'), row(3, 'Alongamento', '1'), row(4, null, '1')];

    expect(data({ rows }).muscleGroups).toEqual(['Peito']);
  });

  it('SHARE-27: puts the muscle groups with more exercises first, ties in the order of the workout', () => {
    const rows = [row(1, 'Ombros', '1'), row(2, 'Peito', '1'), row(3, 'Tríceps', '1'), row(4, 'Tríceps', '1'), row(5, 'Peito', '1'), row(6, 'Tríceps', '1')];

    expect(data({ rows }).muscleGroups).toEqual(['Tríceps', 'Peito', 'Ombros']);
  });

  it('places the workout in its week, Sunday to Saturday, up to its date', () => {
    expect(data().weekPosition).toBe(2);
    expect(data({ doneDates: null }).weekPosition).toBeNull();
    expect(data({ doneDates: new Set() }).weekPosition).toBeNull();
    // A month that could not be read would count the week short.
    expect(data({ weekKnown: false }).weekPosition).toBeNull();
  });
});

describe('SHARE-20: free workout', () => {
  // The server sends codes, never names.
  const record = { activities: ['musculacao', 'peso_do_corpo', 'outra', 'novidade'], duration_minutes: 45, effort: 7, note: 'x' };

  it('lists the activities and never the typed duration, effort or note', () => {
    const share = data({ rows: [], free: { record } });

    expect(share).toMatchObject({ exerciseCount: 0, setCount: null, watch: null });
    // An unknown code stays as it came.
    expect(share.activities).toEqual(['Musculação', 'Peso do corpo', 'Outra atividade', 'novidade']);
    expect(JSON.stringify(share)).not.toMatch(/45|effort|note/);
  });

  it('has nothing to share without a record', () => {
    expect(dayShare({ ...input, rows: [], free: { record: null } }).status).toBe('none');
  });
});

describe('partial-finish: skipped exercises (SHOW-05, SHOW-08)', () => {
  const left = (id: number, category: string): DayRow => ({
    ...row(id, category, null),
    load: { kind: 'skipped', reason: 'pain', pending: false },
  });

  it('counts only what was done: exercises, muscles, sets and loads that went up', () => {
    const rows = [row(1, 'Peito', '40kg', 3, '35kg'), left(2, 'Costas'), left(3, 'Costas')];

    const shared = data({ rows, completed: true, doneDates: null });

    expect(shared).toMatchObject({ exerciseCount: 1, setCount: 3, muscleGroups: ['Peito'], loadIncreases: 1 });
    expect(JSON.stringify(shared)).not.toMatch(/pain|Dor|skip|Costas/);
  });

  it('a day with skipped ones and the rest done can be shared before the server says so', () => {
    expect(data({ rows: [row(1, 'Peito', '40kg'), left(2, 'Costas')], doneDates: null }).exerciseCount).toBe(1);
  });

  it('a day with every exercise skipped cannot, even when concluded', () => {
    const share = dayShare({ ...input, rows: [left(1, 'Peito'), left(2, 'Costas')], completed: true });

    expect(share).toEqual({ status: 'none' });
  });

  it('with one exercise still without a record it is partial', () => {
    const share = dayShare({ ...input, rows: [left(1, 'Peito'), row(2, 'Costas', null)], doneDates: null });

    expect(share).toEqual({ status: 'partial' });
  });
});

describe('isDayConcluded: what the button of the day says', () => {
  const skipped: DayRow = { ...row(1, 'Peito', null), load: { kind: 'skipped', reason: '', pending: false } };
  const day = { date: '2026-12-16', rows: [row(1, 'Peito', '40kg'), row(2, 'Costas', null)], completed: false, doneDates: null };

  it.each([
    ['one exercise without a record', {}, false],
    ['the server concluded it', { completed: true }, true],
    ['every exercise counted on the device', { doneDates: new Set(['2026-12-16']) }, true],
    ['every exercise recorded', { rows: [row(1, 'Peito', '40kg')] }, true],
    ['every exercise skipped, which shares nothing', { rows: [skipped] }, true],
    ['a free workout with a record', { rows: [], free: { record: { activities: [] } as never } }, true],
    ['a free workout without one', { rows: [], free: { record: null } }, false],
    ['no exercise read', { rows: [], completed: true }, false],
  ])('%s', (_name, changes, expected) => {
    expect(isDayConcluded({ ...day, ...changes })).toBe(expected);
  });
});
