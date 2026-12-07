import { editInitial, evaluateEdit, measurementPatch, applyChange } from '@/features/evolution/domain/body';
import type { Measurement } from '@/services/endpoints/body-composition';

const original: Measurement = {
  id: 9,
  measurement_date: '2026-12-01',
  weight: 72.5,
  body_fat_percentage: 18.2,
  muscle_mass: 33.1,
  waist_circumference: 80,
};
const payload = { measurement_date: '2026-12-01', weight: 72.5, body_fat_percentage: 18.2, waist_circumference: 80 };
const TODAY = '2026-12-06';

describe('editInitial (ECL-08)', () => {
  it('fills date, weight, fat and waist with the decimal comma and nothing rounded', () => {
    expect(editInitial(original)).toEqual({ date: '2026-12-01', weight: '72,5', bodyFat: '18,2', waist: '80' });
    expect(editInitial({ ...original, weight: 72.55 }).weight).toBe('72,55');
  });

  it('leaves a null or missing optional field empty', () => {
    expect(editInitial({ ...original, body_fat_percentage: null, waist_circumference: undefined })).toMatchObject({
      bodyFat: '',
      waist: '',
    });
  });
});

describe('measurementPatch (ECL-10)', () => {
  it('is null when nothing changed', () => {
    expect(measurementPatch(original, payload)).toBeNull();
  });

  it('a changed date goes alone, without bmi', () => {
    expect(measurementPatch(original, { ...payload, measurement_date: '2026-12-02' })).toEqual({ measurement_date: '2026-12-02' });
  });

  it('a changed weight goes with bmi null so the server recomputes it', () => {
    expect(measurementPatch(original, { ...payload, weight: 71.5 })).toEqual({ weight: 71.5, bmi: null });
  });

  it('a changed fat and a changed waist go alone', () => {
    expect(measurementPatch(original, { ...payload, body_fat_percentage: 17 })).toEqual({ body_fat_percentage: 17 });
    expect(measurementPatch(original, { ...payload, waist_circumference: 79.5 })).toEqual({ waist_circumference: 79.5 });
  });

  it('an emptied optional field goes as null, once', () => {
    const { body_fat_percentage: _fat, ...withoutFat } = payload;
    expect(measurementPatch(original, withoutFat)).toEqual({ body_fat_percentage: null });
    const { waist_circumference: _waist, ...withoutWaist } = payload;
    expect(measurementPatch(original, withoutWaist)).toEqual({ waist_circumference: null });
  });

  it('an optional field that was empty and stays empty is not sent', () => {
    const sparse = { ...original, body_fat_percentage: null, waist_circumference: undefined };
    expect(measurementPatch(sparse, { measurement_date: '2026-12-01', weight: 72.5 })).toBeNull();
  });

  it('an optional field filled where it was empty goes with its value', () => {
    const sparse = { ...original, body_fat_percentage: null };
    expect(measurementPatch(sparse, payload)).toEqual({ body_fat_percentage: 18.2 });
  });

  it('a zero optional value is a value, not an empty field', () => {
    expect(measurementPatch(original, { ...payload, waist_circumference: 0 })).toEqual({ waist_circumference: 0 });
  });

  it('never touches the fields the app does not edit (muscle mass, stored BMI) unless the weight changes', () => {
    const patch = measurementPatch(original, { ...payload, body_fat_percentage: 17 });
    expect(patch).not.toHaveProperty('muscle_mass');
    expect(patch).not.toHaveProperty('bmi');
  });
});

describe('evaluateEdit (ECL-09)', () => {
  const initial = editInitial(original);

  it('is unchanged, with no errors and no patch, for the form as opened', () => {
    expect(evaluateEdit(original, initial, TODAY)).toEqual({ errors: {}, patch: null, changed: false });
  });

  it('the same value typed with a dot is still unchanged', () => {
    expect(evaluateEdit(original, { ...initial, weight: '72.5' }, TODAY).changed).toBe(false);
  });

  it('a changed field gives the patch and changed', () => {
    expect(evaluateEdit(original, { ...initial, weight: '71,5' }, TODAY)).toEqual({
      errors: {},
      patch: { weight: 71.5, bmi: null },
      changed: true,
    });
  });

  it('an untouched record the rules would refuse (made on the web, without weight) is still unchanged', () => {
    const noWeight = { ...original, weight: null };
    expect(evaluateEdit(noWeight, editInitial(noWeight), TODAY)).toMatchObject({ changed: false, patch: null });
    expect(evaluateEdit(noWeight, { ...editInitial(noWeight), waist: '79' }, TODAY).errors.weight).toBe('Informe o peso.');
  });

  it('shows at most two decimals and never sends a field left as shown', () => {
    const precise = { ...original, body_fat_percentage: 18.234567, weight: 72.456 };
    const opened = editInitial(precise);
    expect(opened).toMatchObject({ weight: '72,46', bodyFat: '18,23' });
    expect(evaluateEdit(precise, opened, TODAY)).toMatchObject({ changed: false, patch: null });
    expect(evaluateEdit(precise, { ...opened, waist: '79' }, TODAY).patch).toEqual({ waist_circumference: 79 });
  });

  it('applies the rules of the new measurement and reads as changed so the errors show', () => {
    const result = evaluateEdit(original, { ...initial, weight: '' }, TODAY);
    expect(result.errors.weight).toBe('Informe o peso.');
    expect(result.patch).toBeNull();
    expect(result.changed).toBe(true);
    expect(evaluateEdit(original, { ...initial, date: '2026-12-07' }, TODAY).errors.date).toBe('A data não pode ser futura.');
    expect(evaluateEdit(original, { ...initial, bodyFat: '101' }, TODAY).errors.bodyFat).toBe('A gordura deve ficar entre 0 e 100%.');
    expect(evaluateEdit(original, { ...initial, waist: 'x' }, TODAY).errors.waist).toBe('Cintura inválida.');
  });
});

describe('applyChange (ECL-10, ECL-12)', () => {
  const measurement = (id: number) => ({
    id,
    measurement_date: '2026-11-0' + id,
    weight: 70 + id,
    body_fat_percentage: null,
    muscle_mass: null,
    waist_circumference: null,
  });
  const history = {
    total: 2,
    measurements: [measurement(1), measurement(2)],
    weight_trend: 'up' as const,
    latest_weight: 72,
    weight_change: 1,
  };

  it('a change that leaves weight and date alone keeps the summary of the server', () => {
    expect(applyChange(history, 2, { waist_circumference: 80 })).toEqual({
      ...history,
      measurements: [measurement(1), { ...measurement(2), waist_circumference: 80 }],
    });
  });

  it('a new weight or date, or a removal, leaves the summary blank', () => {
    const blank = { weight_trend: null, latest_weight: null, weight_change: null };
    expect(applyChange(history, 2, { measurement_date: '2026-10-01' })).toMatchObject(blank);
    expect(applyChange(history, 2, null)).toEqual({ ...blank, total: 1, measurements: [measurement(1)] });
  });
});
