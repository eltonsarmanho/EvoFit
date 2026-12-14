import {
  ageAt,
  compositionViews,
  latestComposition,
  musclePercentage,
  muscleSize,
  scaleFor,
  weightParts,
} from '@/features/evolution/domain/composition';
import { figureShape, waterLevel } from '@/features/evolution/domain/figure';
import type { Measurement } from '@/services/endpoints/body-composition';

const m = (extra: Partial<Measurement> = {}): Measurement => ({
  id: 1,
  measurement_date: '2026-12-14',
  weight: 81.9,
  ...extra,
});

const band = (...args: Parameters<typeof scaleFor>) => {
  const scale = scaleFor(...args);
  return scale && scale.labels[scale.index];
};

describe('ranges (BFIG-04)', () => {
  it('agrees with what the scale app says of a real measurement of a man', () => {
    expect(band('fat', 19.6, 'M', 30)).toBe('Normal');
    expect(band('muscle', 39.9, 'M', 30)).toBe('Alto');
    expect(band('visceral', 6, 'M', 30)).toBe('Normal');
    expect(band('bmi', 27.4, 'M', 30)).toBe('Sobrepeso');
  });

  it.each([
    ['fat', 7.9, 'M', 30, 'Baixo'],
    ['fat', 8, 'M', 30, 'Normal'],
    ['fat', 19.9, 'M', 30, 'Normal'],
    ['fat', 20, 'M', 30, 'Alto'],
    ['fat', 25, 'M', 30, 'Muito alto'],
    ['fat', 21, 'M', 40, 'Normal'],
    ['fat', 13, 'M', 60, 'Normal'],
    ['fat', 32.9, 'F', 39, 'Normal'],
    ['fat', 33, 'F', 39, 'Alto'],
    ['fat', 33, 'F', 40, 'Normal'],
    ['fat', 36, 'F', 80, 'Alto'],
    ['muscle', 30.4, 'F', 25, 'Alto'],
    ['muscle', 33.2, 'M', 50, 'Normal'],
    ['muscle', 32.8, 'M', 70, 'Baixo'],
    ['visceral', 9, null, 30, 'Normal'],
    ['visceral', 10, null, 30, 'Alto'],
    ['visceral', 15, null, 30, 'Muito alto'],
    ['bmi', 18.4, null, 30, 'Abaixo do peso'],
    ['bmi', 18.5, null, 30, 'Normal'],
    ['bmi', 30, null, 90, 'Obesidade'],
  ] as const)('%s %p of %s at %p is %s', (metric, value, sex, age, label) => {
    expect(band(metric, value, sex, age)).toBe(label);
  });

  it('follows the number on screen, however it rounds', () => {
    expect(band('fat', 19.96, 'M', 30)).toBe('Alto'); // written 20,0
    expect(band('fat', 19.95, 'M', 30)).toBe('Normal'); // written 19,9
    expect(band('visceral', 9.5, null, 30)).toBe('Alto'); // written Nível 10
    expect(band('visceral', 14.4, null, 30)).toBe('Alto'); // written Nível 14
    expect(band('visceral', 14.5, null, 30)).toBe('Muito alto'); // written Nível 15
  });

  it('writes the limits of the normal band', () => {
    expect(scaleFor('fat', 19.6, 'M', 30)?.normal).toBe('8,0% a 19,9%');
    expect(scaleFor('visceral', 6, 'M', 30)?.normal).toBe('até o nível 9');
    expect(scaleFor('bmi', 27.4, null, 30)?.normal).toBe('18,5 a 24,9 kg/m²');
  });

  it('classifies nothing where the range does not apply', () => {
    for (const metric of ['fat', 'muscle', 'visceral', 'bmi'] as const) {
      expect(scaleFor(metric, 20, 'M', null)).toBeNull();
      expect(scaleFor(metric, 20, 'M', 17)).toBeNull();
    }
    for (const metric of ['fat', 'muscle', 'visceral'] as const) expect(scaleFor(metric, 20, 'M', 81)).toBeNull();
    expect(scaleFor('fat', 20, null, 30)).toBeNull();
    expect(scaleFor('muscle', 35, null, 30)).toBeNull();
  });

  it('counts the age on the date of the measurement', () => {
    expect(ageAt('1986-12-14', '2026-12-14')).toBe(40);
    expect(ageAt('1986-12-15', '2026-12-14')).toBe(39);
    expect(ageAt(null, '2026-12-14')).toBeNull();
    expect(ageAt('', '2026-12-14')).toBeNull();
  });
});

describe('which measurement and which views (BFIG-01, BFIG-03)', () => {
  it('takes the newest one with composition, not a newer one with weight alone', () => {
    const sorted = [m({ id: 3 }), m({ id: 2, body_fat_percentage: 20 }), m({ id: 1, body_fat_percentage: 25 })];
    expect(latestComposition(sorted)?.id).toBe(2);
    expect(latestComposition([m({ bmi: 27, waist_circumference: 90 })])).toBeNull();
  });

  it('offers a view only with its numbers', () => {
    expect(compositionViews(m({ body_fat_percentage: 20 }))).toEqual(['fat']);
    expect(compositionViews(m({ skeletal_muscle_mass: 32 }))).toEqual(['muscle']);
    expect(
      compositionViews(m({ visceral_fat: 6, skeletal_muscle_percentage: 39, body_water_percentage: 58 })),
    ).toEqual(['fat', 'muscle', 'water']);
  });
});

describe('split of the weight (BFIG-05)', () => {
  const kg = (value: Measurement) => weightParts(value)?.map((p) => [p.key, Math.round(p.kg * 10) / 10]);

  it('adds up to the weight', () => {
    expect(kg(m({ fat_mass: 16, skeletal_muscle_mass: 32.6, bone_mass: 3.9 }))).toEqual([
      ['fat', 16],
      ['muscle', 32.6],
      ['bone', 3.9],
      ['rest', 29.4],
    ]);
  });

  it('takes a mass from its share of the weight when only that was recorded', () => {
    expect(kg(m({ weight: 80, body_fat_percentage: 20, skeletal_muscle_percentage: 40 }))).toEqual([
      ['fat', 16],
      ['muscle', 32],
      ['rest', 32],
    ]);
  });

  it('is not drawn without fat and muscle, or when the numbers do not fit in the weight', () => {
    expect(weightParts(m({ body_fat_percentage: 20 }))).toBeNull();
    expect(weightParts(m({ weight: null, fat_mass: 16, skeletal_muscle_mass: 32 }))).toBeNull();
    expect(weightParts(m({ weight: 50, fat_mass: 30, skeletal_muscle_mass: 25 }))).toBeNull();
  });
});

describe('the drawing follows the numbers (BFIG-02)', () => {
  it('is wider with a higher BMI and has a wider waist with more fat', () => {
    expect(figureShape('M', 30, 20).width).toBeGreaterThan(figureShape('M', 22, 20).width);
    expect(figureShape('M', 25, 28).waist).toBeGreaterThan(figureShape('M', 25, 14).waist);
    expect(figureShape(null, null, null)).toEqual({ sex: null, width: 1, waist: 1, limb: 1 });
  });

  it('has larger muscles with more skeletal muscle', () => {
    expect(muscleSize(44, 'M', 30)).toBeGreaterThan(muscleSize(33, 'M', 30));
    expect(muscleSize(null, 'M', 30)).toBe(1);
  });

  it('takes the share of muscle from the mass when only the mass was recorded', () => {
    expect(musclePercentage(m({ weight: 80, skeletal_muscle_mass: 20 }))).toBe(25);
    expect(musclePercentage(m({ weight: null, skeletal_muscle_mass: 20 }))).toBeNull();
    expect(musclePercentage(m({ skeletal_muscle_percentage: 39.9, skeletal_muscle_mass: 20 }))).toBe(39.9);
  });

  it('raises the water with its share of the body', () => {
    expect(waterLevel(60)).toBeLessThan(waterLevel(45));
  });
});
