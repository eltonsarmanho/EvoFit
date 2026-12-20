import { formatClock, parseRestSeconds, spokenTime } from '@/features/training/domain/rest';

describe('parseRestSeconds (TRAIN-44)', () => {
  it('reads <n>seg from the details text', () => {
    expect(parseRestSeconds('4 Séries, 15-12-10 repetições, 45seg de Descanso')).toBe(45);
  });

  it('accepts a space and any case', () => {
    expect(parseRestSeconds('60 seg')).toBe(60);
    expect(parseRestSeconds('60SEG')).toBe(60);
  });

  // The server also writes the rest as "60s" (plans of the AI, the editor options) and "2 min", as the website reads them.
  it.each([
    ['the AI plan, labeled', 'Series: 3 | Reps: 10 a 12 | Descanso: 60s | Metodo: x | Obs: y', 60],
    ['the AI plan with a note', 'Series: 4 | Reps: 8 | Descanso: 120s | Obs: Referencia ciclo anterior: 45kg', 120],
    ['minutes, labeled', 'Series: 3 | Reps: 12 | Descanso: 2 min', 120],
    ['minutes, counted', '3 Séries, 12 Repetições, 2min de Descanso', 120],
    ['seconds, counted', '3 Séries, 12 Repetições, 45s de Descanso', 45],
    ['a bare number is seconds', 'Series: 3 | Reps: 12 | Descanso: 90', 90],
    ['a range takes the larger', 'Series: 3 | Reps: 12 | Descanso: 45-60s', 60],
    ['the word seconds', '3 Séries, 12 Repetições, 30 segundos de Descanso', 30],
    ['a lone time part', '3 Séries, 12 Repetições, 60s', 60],
  ])('TRAIN-44: reads the rest of %s', (_, details, seconds) => {
    expect(parseRestSeconds(details)).toBe(seconds);
  });

  it('TRAIN-44: does not take the sets, the repetitions or a note for the rest', () => {
    expect(parseRestSeconds('3 Séries, 12 Repetições')).toBeNull();
    expect(parseRestSeconds('Series: 3 | Reps: 12')).toBeNull();
    expect(parseRestSeconds('Series: 3 | Reps: 30s')).toBeNull();
    expect(parseRestSeconds('Series: 3 | Reps: 15m | Obs: 5 min de aquecimento')).toBeNull();
    expect(parseRestSeconds('Series: 3 | Reps: 12 | Descanso: sem')).toBeNull();
    expect(parseRestSeconds('Series: 3 | Reps: 12 | Descanso: 0s')).toBeNull();
  });

  it('is null without the segment', () => {
    expect(parseRestSeconds('4 Séries, 12 repetições')).toBeNull();
  });

  it('is null for 0seg', () => {
    expect(parseRestSeconds('0seg')).toBeNull();
  });

  it('is null for null details', () => {
    expect(parseRestSeconds(null)).toBeNull();
  });
});

describe('SETROW-30, SETROW-34: the time as a clock and in words', () => {
  it.each([
    [72, '01:12', '1 minuto e 12 segundos'],
    [45, '00:45', '45 segundos'],
    [120, '02:00', '2 minutos'],
    [601, '10:01', '10 minutos e 1 segundo'],
    [1, '00:01', '1 segundo'],
    [0, '00:00', '0 segundos'],
  ])('%p s is %p and %p', (seconds, clock, words) => {
    expect(formatClock(seconds)).toBe(clock);
    expect(spokenTime(seconds)).toBe(words);
  });

  it('never goes below zero', () => {
    expect(formatClock(-3)).toBe('00:00');
  });
});
