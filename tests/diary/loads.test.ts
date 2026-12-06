import { describeLoad, formatVariation, topLoad } from '@/features/diary/domain/loads';

describe('DIARY-32: topLoad', () => {
  it.each([
    ['40-45kg', 45],
    ['85kg', 85],
    ['42,5kg', 42.5],
    ['42.5kg', 42.5],
    ['10-20-30kg', 30],
    ['45-40kg', 45],
  ])('%s is %d', (text, expected) => {
    expect(topLoad(text)).toBe(expected);
  });

  it.each([
    ['40', 40],
    ['42,5', 42.5],
    ['42.5', 42.5],
    ['40 kg', 40],
    ['40KG', 40],
    [' 10-20-30kg ', 30],
    ['10-20-30', 30],
    ['1-2', 2], // a pyramid of two values: the top one
  ])('%j is a known format with top load %d', (text, expected) => {
    expect(topLoad(text)).toBe(expected);
  });

  it.each(['', null, undefined, 'peso livre', 'kg'])('%j has no number', (text) => {
    expect(topLoad(text)).toBeNull();
  });

  // "3x12" is 3 sets of 12 reps, not a load: unknown formats give no load and so no variation.
  it.each(['3x12', '3 x 12', '12 reps', 'elástico 2', '40kg 3x12', '-40kg', '40-kg', '10x', '40kg 3x'])(
    '%j is not a known load format',
    (text) => {
      expect(topLoad(text)).toBeNull();
    },
  );
});

describe('DIARY-32: formatVariation', () => {
  it('writes a rise with + and a decimal comma', () => {
    expect(formatVariation(40, 42.5)).toBe('+2,5 kg');
    expect(formatVariation(40, 45)).toBe('+5 kg');
  });

  it('writes a drop with the minus sign U+2212', () => {
    expect(formatVariation(45, 40)).toBe('−5 kg');
    expect(formatVariation(45, 40)?.charCodeAt(0)).toBe(0x2212);
  });

  it('writes igual when the loads are equal', () => {
    expect(formatVariation(40, 40)).toBe('igual');
  });

  it('is null when either side has no number', () => {
    expect(formatVariation(null, 40)).toBeNull();
    expect(formatVariation(40, null)).toBeNull();
    expect(formatVariation(null, null)).toBeNull();
  });

  it('does not leak float noise', () => {
    expect(formatVariation(0.1, 0.3)).toBe('+0,2 kg');
  });
});

describe('DIARY-16: describeLoad', () => {
  it('an empty load is Peso corporal', () => {
    expect(describeLoad('')).toBe('Peso corporal');
    expect(describeLoad(null)).toBe('Peso corporal');
  });

  it('a known or unknown format comes back as it came', () => {
    expect(describeLoad('40-45kg')).toBe('40-45kg');
    expect(describeLoad('elástico azul')).toBe('elástico azul');
  });
});
