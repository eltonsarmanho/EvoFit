import {
  measurementLabel,
  sortMeasurements,
  trendText,
  validateMeasurement,
  weightChangeText,
  weightSeries,
  seriesSummary,
  type MeasurementInput,
} from '@/features/evolution/domain/body';
import type { Measurement } from '@/services/endpoints/body-composition';

const m = (id: number, date: string, weight: number | null, extra: Partial<Measurement> = {}): Measurement => ({
  id,
  measurement_date: date,
  weight,
  ...extra,
});

describe('sortMeasurements (EVO-11)', () => {
  it('orders by date descending whatever the order received', () => {
    const list = [m(1, '2026-11-01', 70), m(3, '2026-12-01', 72), m(2, '2026-11-15', 71)];
    expect(sortMeasurements(list).map((x) => x.id)).toEqual([3, 2, 1]);
    expect(sortMeasurements([...list].reverse()).map((x) => x.id)).toEqual([3, 2, 1]);
  });

  it('breaks a date tie by id descending and does not mutate the input', () => {
    const list = [m(5, '2026-12-01', 70), m(9, '2026-12-01', 71), m(7, '2026-12-01', 72)];
    expect(sortMeasurements(list).map((x) => x.id)).toEqual([9, 7, 5]);
    expect(list.map((x) => x.id)).toEqual([5, 9, 7]);
  });
});

describe('weightSeries (EVO-11)', () => {
  it('drops a measurement without weight and orders oldest first', () => {
    const list = [m(3, '2026-12-01', 72), m(2, '2026-11-15', null), m(1, '2026-11-01', 70), m(4, '2026-11-20', undefined as never)];
    expect(weightSeries(list)).toEqual([
      { id: 1, date: '2026-11-01', value: 70 },
      { id: 3, date: '2026-12-01', value: 72 },
    ]);
  });

  it('orders same-date points by id ascending', () => {
    expect(weightSeries([m(8, '2026-12-01', 71), m(6, '2026-12-01', 70)]).map((p) => p.id)).toEqual([6, 8]);
  });

  it('is empty when nobody has weight', () => {
    expect(weightSeries([m(1, '2026-12-01', null)])).toEqual([]);
    expect(weightSeries([])).toEqual([]);
  });
});

describe('weightChangeText and trendText (EVO-08)', () => {
  it.each([
    [1.5, '+1,5 kg'],
    [-2, '−2,0 kg'],
    [0, 'sem variação'],
    [0.04, 'sem variação'],
    [-0.04, 'sem variação'],
    [12.34, '+12,3 kg'],
  ])('change %d reads "%s"', (change, text) => {
    expect(weightChangeText(change)).toBe(text);
  });

  it('has no text without a change', () => {
    expect(weightChangeText(null)).toBeNull();
    expect(weightChangeText(undefined)).toBeNull();
  });

  it.each([
    ['up', 'subindo'],
    ['down', 'descendo'],
    ['stable', 'estável'],
    [null, null],
  ] as const)('trend %s reads %s', (trend, text) => {
    expect(trendText(trend)).toBe(text);
  });
});

describe('measurementLabel (EVO-09)', () => {
  it('lists the date and every value present, in pt-BR', () => {
    const label = measurementLabel(
      m(1, '2026-12-01', 72.5, { body_fat_percentage: 18.2, muscle_mass: 33.1, waist_circumference: 80 }),
    );
    expect(label).toBe('Medição de 01/12/2026: peso 72,5 kg, gordura 18,2%, massa muscular 33,1 kg, cintura 80,0 cm.');
  });

  it('leaves out what is null and says so when nothing is left', () => {
    expect(measurementLabel(m(1, '2026-12-01', null, { muscle_mass: 30 }))).toBe(
      'Medição de 01/12/2026: massa muscular 30,0 kg.',
    );
    expect(measurementLabel(m(1, '2026-12-01', null))).toBe('Medição de 01/12/2026: sem valores.');
  });

  it('keeps a zero value (0 is a value)', () => {
    expect(measurementLabel(m(1, '2026-12-01', 70, { body_fat_percentage: 0 }))).toContain('gordura 0,0%');
  });
});

describe('validateMeasurement (EVO-13)', () => {
  const TODAY = '2026-12-06';
  const valid: MeasurementInput = { date: TODAY, weight: '72,5', bodyFat: '', waist: '' };
  const check = (patch: Partial<MeasurementInput>) => validateMeasurement({ ...valid, ...patch }, TODAY);

  it('accepts a valid form with decimal comma and builds the numeric payload', () => {
    expect(check({})).toEqual({ errors: {}, payload: { measurement_date: TODAY, weight: 72.5 } });
  });

  it('accepts a decimal dot and trims the text', () => {
    expect(check({ weight: ' 72.5 ' }).payload).toEqual({ measurement_date: TODAY, weight: 72.5 });
  });

  it('includes the optional fields only when informed', () => {
    expect(check({ bodyFat: '18,5', waist: '80.5' }).payload).toEqual({
      measurement_date: TODAY,
      weight: 72.5,
      body_fat_percentage: 18.5,
      waist_circumference: 80.5,
    });
  });

  it.each([
    ['empty', '', 'Informe o peso.'],
    ['zero', '0', 'O peso deve ser maior que 0 e até 500 kg.'],
    ['negative', '-3', 'O peso deve ser maior que 0 e até 500 kg.'],
    ['500,1', '500,1', 'O peso deve ser maior que 0 e até 500 kg.'],
    ['text', 'abc', 'Peso inválido.'],
    ['two separators', '72,5,1', 'Peso inválido.'],
  ])('weight %s is an error on the weight and sends nothing', (_label, weight, message) => {
    expect(check({ weight })).toEqual({ errors: { weight: message }, payload: null });
  });

  it.each(['500', '0,1'])('weight %s is valid', (weight) => {
    expect(check({ weight }).errors).toEqual({});
  });

  it('body fat is limited to 0..100 and must be a number', () => {
    expect(check({ bodyFat: '100,1' }).errors).toEqual({ bodyFat: 'A gordura deve ficar entre 0 e 100%.' });
    expect(check({ bodyFat: '-1' }).errors).toEqual({ bodyFat: 'A gordura deve ficar entre 0 e 100%.' });
    expect(check({ bodyFat: 'x' }).errors).toEqual({ bodyFat: 'Gordura inválida.' });
    expect(check({ bodyFat: '0' }).payload?.body_fat_percentage).toBe(0);
    expect(check({ bodyFat: '100' }).payload?.body_fat_percentage).toBe(100);
  });

  it('waist is limited to 0..300 and must be a number', () => {
    expect(check({ waist: '301' }).errors).toEqual({ waist: 'A cintura deve ficar entre 0 e 300 cm.' });
    expect(check({ waist: '-1' }).errors).toEqual({ waist: 'A cintura deve ficar entre 0 e 300 cm.' });
    expect(check({ waist: 'x' }).errors).toEqual({ waist: 'Cintura inválida.' });
    expect(check({ waist: '0' }).payload?.waist_circumference).toBe(0);
    expect(check({ waist: '300' }).payload?.waist_circumference).toBe(300);
  });

  it('a future date is an error, today and the past are valid', () => {
    expect(check({ date: '2026-12-07' })).toEqual({ errors: { date: 'A data não pode ser futura.' }, payload: null });
    expect(check({ date: '2026-12-05' }).errors).toEqual({});
  });

  it.each(['', '06/12/2026', '2026-02-30', '2026-13-01'])('date "%s" is invalid', (date) => {
    expect(check({ date }).errors).toEqual({ date: 'Informe uma data válida.' });
  });

  it('reports every wrong field at once', () => {
    expect(check({ date: '2027-01-01', weight: '', bodyFat: '101', waist: '301' }).errors).toEqual({
      date: 'A data não pode ser futura.',
      weight: 'Informe o peso.',
      bodyFat: 'A gordura deve ficar entre 0 e 100%.',
      waist: 'A cintura deve ficar entre 0 e 300 cm.',
    });
  });
});

const weightSummary = (series: Parameters<typeof seriesSummary>[2]) => seriesSummary('Peso', ' kg', series);

describe('weightSummary (EVO-07)', () => {
  const point = (id: number, date: string, value: number) => ({ id, date, value });

  it('gives period, extremes and last value in pt-BR', () => {
    expect(weightSummary([point(1, '2026-11-01', 70), point(2, '2026-11-15', 73.25), point(3, '2026-12-01', 72.5)])).toBe(
      'Peso de 01/11 a 01/12: mínimo 70,0 kg, máximo 73,3 kg, último 72,5 kg.',
    );
  });

  it('a single point and no point have their own text', () => {
    expect(weightSummary([point(1, '2026-12-01', 72.5)])).toBe('Peso em 01/12: 72,5 kg.');
    expect(weightSummary([])).toBe('Peso: sem medições.');
  });
});
