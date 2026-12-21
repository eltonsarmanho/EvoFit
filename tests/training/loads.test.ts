import { isPyramid, loadEntryCount, loadText, prefillLoads, previousText, resolveLoads, setCount, startingWeight, stepLoad, validateLoad } from '@/features/training/domain/loads';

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

  it('gives one entry per set for a non-pyramid exercise (SETROW-01)', () => {
    expect(prefillLoads('40kg', ex('12', 4))).toEqual(['40', '40', '40', '40']);
    expect(prefillLoads(null, ex('12', 4))).toEqual(['', '', '', '']);
    expect(prefillLoads('10-20-30kg', ex('12', 4))).toEqual(['', '', '', '']);
  });

  it('SETROW-07: one value per set when the count matches the sets of a non-pyramid exercise', () => {
    expect(prefillLoads('30-32.5-32.5-32.5kg', ex('12', 4))).toEqual(['30', '32.5', '32.5', '32.5']);
    expect(loadEntryCount(ex('12', 4))).toBe(4);
    expect(loadEntryCount(ex(null, null))).toBe(1);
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

describe('SETROW-05: resolveLoads', () => {
  it('an empty entry takes the load above it and the first stays empty', () => {
    expect(resolveLoads(['40', '', '45', ''])).toEqual(['40', '40', '45', '45']);
    expect(resolveLoads(['', '', '30'])).toEqual(['', '', '30']);
    expect(resolveLoads([' 20 ', ' '])).toEqual(['20', '20']);
    expect(resolveLoads([])).toEqual([]);
  });

  it('UXS-41: in a pyramid an empty entry stays empty, which is bodyweight', () => {
    expect(resolveLoads(['40', '', '45', ''], true)).toEqual(['40', '', '45', '']);
    expect(resolveLoads([' 20 ', ' '], true)).toEqual(['20', '']);
  });
});

describe('SETROW-08: loadText', () => {
  it('writes the load in kg with a comma, and nothing for an empty one', () => {
    expect(loadText('37.5')).toBe('37,5 kg');
    expect(loadText('30')).toBe('30 kg');
    expect(loadText('')).toBeNull();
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

describe('SINGLE-04, SINGLE-05: stepLoad', () => {
  it.each([
    ['17,5', 1, [], '20'],
    ['20', -1, [], '17,5'],
    ['17.5', 1, [], '20'],
    ['0', 1, [], '2,5'],
    ['2,5', -1, [], '0'],
    ['1', -1, [], '0'],
    ['997', 1, [], '999'],
    ['999', 1, [], '999'],
    ['17,3', 1, [], '19,8'],
    ['', 1, [], '2,5'],
    ['  ', 1, [], '2,5'],
    ['', 1, ['15'], '17,5'],
    ['', 1, ['', '12.5'], '15'],
    ['', 1, ['10-20-30kg'], '12,5'],
    ['', -1, [], '0'],
    ['', -1, ['15'], '12,5'],
    ['7', 1, ['15'], '9,5'],
    ['2,6', -1, [], '0,1'],
    ['17,3', -1, [], '14,8'],
    ['0,3', 1, [], '2,8'],
    ['', 1, ['10', '20', '30'], '12,5'],
  ] as const)('stepLoad(%p, %p, %p) is %p', (text, direction, previous, expected) => {
    expect(stepLoad(text, direction, [...previous])).toBe(expected);
  });

  it.each(['25a', '1000', '-5', '12,55', 'abc'])('is null for the invalid text %p', (text) => {
    expect(stepLoad(text, 1, ['15'])).toBeNull();
    expect(stepLoad(text, -1, ['15'])).toBeNull();
  });
});

describe('SINGLE-01: previousText', () => {
  it('is null when nothing is known', () => {
    expect(previousText([])).toBeNull();
    expect(previousText(['', ''])).toBeNull();
  });

  it('is one load, with a comma, when they are all the same', () => {
    expect(previousText(['15', '15', '15'])).toBe('15 kg');
    expect(previousText(['17.5'])).toBe('17,5 kg');
  });

  it('writes the loads in order when they differ', () => {
    expect(previousText(['10', '20', '30'])).toBe('10-20-30 kg');
    expect(previousText(['10', '', '12.5'])).toBe('10-12,5 kg');
  });
});
