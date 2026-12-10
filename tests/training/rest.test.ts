import { formatClock, parseRestSeconds, spokenTime } from '@/features/training/domain/rest';

describe('parseRestSeconds (TRAIN-44)', () => {
  it('reads <n>seg from the details text', () => {
    expect(parseRestSeconds('4 Séries, 15-12-10 repetições, 45seg de Descanso')).toBe(45);
  });

  it('accepts a space and any case', () => {
    expect(parseRestSeconds('60 seg')).toBe(60);
    expect(parseRestSeconds('60SEG')).toBe(60);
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
