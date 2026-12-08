import { isPyramid, prefillLoads, setCount, stepLoad, validateLoad, startingWeight } from '@/features/training/domain/loads';

const ex = (planned_reps: string | null, planned_sets: number | null = null) => ({ planned_reps, planned_sets });

describe('isPyramid (TRAIN-05)', () => {
  it.each([
    ['15-12-10', true],
    ['10-12', true],
    ['12', false],
    ['', false],
    [null, false],
  ])('isPyramid(%p) is %p', (reps, expected) => {
    expect(isPyramid(reps)).toBe(expected);
  });
});

describe('setCount (TRAIN-05)', () => {
  it('is the number of pyramid values', () => {
    expect(setCount(ex('15-12-10', 4))).toBe(3);
    expect(setCount(ex('10-12', 5))).toBe(2);
  });

  it('is planned_sets when not a pyramid', () => {
    expect(setCount(ex('12', 4))).toBe(4);
    expect(setCount(ex(null, 3))).toBe(3);
  });

  it('is 1 when planned_sets is 0 or null', () => {
    expect(setCount(ex('12', 0))).toBe(1);
    expect(setCount(ex('12', null))).toBe(1);
    expect(setCount(ex(null, null))).toBe(1);
  });
});

describe('prefillLoads (TRAIN-06)', () => {
  it('uses one value per step when the count matches the pyramid', () => {
    expect(prefillLoads('10-20-30kg', ex('15-12-10', 3))).toEqual(['10', '20', '30']);
  });

  it('repeats a single value on every step of a pyramid', () => {
    expect(prefillLoads('40', ex('15-12-10', 3))).toEqual(['40', '40', '40']);
    expect(prefillLoads('40kg', ex('15-12-10', 3))).toEqual(['40', '40', '40']);
  });

  it('gives empty entries when the value count differs from the steps', () => {
    expect(prefillLoads('10-20kg', ex('15-12-10', 3))).toEqual(['', '', '']);
  });

  it('gives empty entries for an empty or null weight', () => {
    expect(prefillLoads('', ex('15-12-10', 3))).toEqual(['', '', '']);
    expect(prefillLoads(null, ex('15-12-10', 3))).toEqual(['', '', '']);
  });

  it('gives a single entry for a non-pyramid exercise (TRAIN-05)', () => {
    expect(prefillLoads('40kg', ex('12', 4))).toEqual(['40']);
    expect(prefillLoads(null, ex('12', 4))).toEqual(['']);
    expect(prefillLoads('10-20-30kg', ex('12', 4))).toEqual(['']);
  });
});

describe('validateLoad (TRAIN-08)', () => {
  it.each([
    ['', ''],
    ['0', '0'],
    ['999', '999'],
    ['42.5', '42.5'],
    ['42,5', '42.5'],
  ])('accepts %p as %p', (text, value) => {
    expect(validateLoad(text)).toEqual({ ok: true, value });
  });

  it.each(['-1', '1000', '42.55', 'abc', '1e3'])('rejects %p', (text) => {
    expect(validateLoad(text)).toEqual({ ok: false });
  });
});

describe('stepLoad (TRAIN-07)', () => {
  it('adds and subtracts 2.5', () => {
    expect(stepLoad('40', 2.5)).toBe('42.5');
    expect(stepLoad('42.5', -2.5)).toBe('40');
    expect(stepLoad('42,5', 2.5)).toBe('45');
  });

  it('never goes below 0', () => {
    expect(stepLoad('0', -2.5)).toBe('0');
    expect(stepLoad('1', -2.5)).toBe('0');
  });

  it('never goes above 999', () => {
    expect(stepLoad('998', 2.5)).toBe('999');
    expect(stepLoad('999', 2.5)).toBe('999');
  });

  it('starts from 0 when the entry is empty', () => {
    expect(stepLoad('', 2.5)).toBe('2.5');
    expect(stepLoad('', -2.5)).toBe('0');
  });
});

describe('LOAD-03: where the load field starts', () => {
  const server = { weight: '20kg', last_session_weight: null };

  it('uses the record of the date over the last session', () => {
    expect(startingWeight({ weight: '50kg', last_session_weight: '45kg', recorded: { actual_weight: '50kg' } })).toBe('50kg');
  });

  it('uses the last session without a record', () => {
    expect(startingWeight({ weight: '45kg', last_session_weight: '45kg', recorded: null })).toBe('45kg');
  });

  it('is empty without both, even with a trainer default', () => {
    expect(startingWeight({ ...server, recorded: null })).toBeNull();
  });

  it('a record without load stays empty, the last session is not used', () => {
    expect(startingWeight({ weight: '', last_session_weight: '45kg', recorded: { actual_weight: '' } })).toBe('');
  });

  it('keeps the resolved weight with a server that does not tell the record', () => {
    expect(startingWeight(server)).toBe('20kg');
  });
});
