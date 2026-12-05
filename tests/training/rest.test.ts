import { parseRestSeconds } from '@/features/training/domain/rest';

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
