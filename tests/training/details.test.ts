import { describeDetails } from '@/features/training/domain/details';
import { parseRestSeconds } from '@/features/training/domain/rest';

describe('SETLAY-20: the prescription without "Obs:"', () => {
  it('drops the label of the observation and keeps the other segments as they are', () => {
    expect(describeDetails('Series: 4 | Reps: 12-10-10-8 | Descanso: 60s | Obs: Referencia ciclo anterior: 45kg')).toBe(
      'Series: 4 | Reps: 12-10-10-8 | Descanso: 60s | Referencia ciclo anterior: 45kg',
    );
  });

  it('accepts the label in any case and only at the start of a segment', () => {
    expect(describeDetails('Series: 3 | OBS: troque o aparelho')).toBe('Series: 3 | troque o aparelho');
    expect(describeDetails('Series: 3 | Metodo: bi-set | obs:sem pausa')).toBe('Series: 3 | Metodo: bi-set | sem pausa');
    expect(describeDetails('Series: 3 | Cuidado, Obs: do professor')).toBe('Series: 3 | Cuidado, Obs: do professor');
  });

  it('shows only the text when the details are just the observation', () => {
    expect(describeDetails('Obs: texto')).toBe('texto');
  });

  it('leaves no dangling separator when the observation is empty', () => {
    expect(describeDetails('Series: 3 | Obs: ')).toBe('Series: 3');
    expect(describeDetails('Obs:')).toBe('');
  });

  it('leaves a text without the label as it was', () => {
    expect(describeDetails('Series: 3 | Reps: 10 a 12')).toBe('Series: 3 | Reps: 10 a 12');
  });
});

describe('SETLAY-21: the rest is read from the original text', () => {
  it('still finds the rest time next to an observation', () => {
    expect(parseRestSeconds('Series: 3 | 90seg | Obs: leve')).toBe(90);
  });
});
