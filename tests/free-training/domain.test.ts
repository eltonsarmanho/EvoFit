import { ACTIVITY_GROUPS, activityLabel, effortText, EMPTY_FORM, formOf, readForm, shownRecord } from '@/features/free-training/domain';

const full = { activities: ['corrida'], minutes: '40', effort: 5, note: '  leve  ' };

describe('FREE-05: the activities', () => {
  it('has the five groups of the spec with the codes of the server', () => {
    expect(ACTIVITY_GROUPS.map((group) => group.name)).toEqual([
      'Força',
      'Aeróbico',
      'Flexibilidade',
      'Equilíbrio e coordenação',
      'Esportes',
    ]);
    expect(ACTIVITY_GROUPS.flatMap((group) => group.activities.map(([code]) => code))).toEqual([
      'musculacao', 'peso_do_corpo', 'funcional',
      'caminhada', 'corrida', 'bicicleta', 'natacao', 'eliptico', 'remo', 'escada', 'corda', 'danca', 'hiit',
      'alongamento', 'mobilidade', 'yoga',
      'pilates', 'tai_chi', 'equilibrio',
      'futebol', 'volei', 'basquete', 'tenis', 'lutas', 'outra',
    ]);
    expect(activityLabel('tai_chi')).toBe('Tai chi');
    expect(activityLabel('novo')).toBe('novo');
  });
});

describe('FREE-06, FREE-07: reading the form', () => {
  it('gives the record of a complete form, with the note trimmed', () => {
    expect(readForm(full)).toEqual({ record: { activities: ['corrida'], duration_minutes: 40, effort: 5, note: 'leve' } });
    expect(readForm({ ...full, note: ' ' })).toMatchObject({ record: { note: null } });
    expect(readForm({ ...full, effort: 0, minutes: '600' })).toMatchObject({ record: { effort: 0, duration_minutes: 600 } });
    expect(readForm({ ...full, minutes: '1' })).toMatchObject({ record: { duration_minutes: 1 } });
  });

  it('says everything that is missing', () => {
    expect(readForm(EMPTY_FORM)).toEqual({
      missing: 'Para concluir, marque ao menos uma atividade, informe a duração de 1 a 600 minutos, escolha o esforço.',
    });
  });

  it.each(['0', '601', '1.5', '-3', 'abc', ''])('refuses the duration "%s"', (minutes) => {
    expect(readForm({ ...full, minutes })).toEqual({ missing: 'Para concluir, informe a duração de 1 a 600 minutos.' });
  });

  it('turns a stored record back into the form, and names the effort', () => {
    expect(formOf({ activities: ['yoga'], duration_minutes: 30, effort: 3, note: null })).toEqual({
      activities: ['yoga'],
      minutes: '30',
      effort: 3,
      note: '',
    });
    expect(effortText(0)).toBe('0 de 10, Repouso');
    expect(effortText(10)).toBe('10 de 10, Máximo');
  });
});

describe('FREE-10: which record is shown', () => {
  const server = { activities: ['yoga'], duration_minutes: 10, effort: 1, note: null };
  const typed = { ...server, effort: 9 };
  const local = (updatedAt: number, waiting: boolean) => ({ record: typed, updatedAt, waiting });

  it('what waits to be sent wins even over a newer read', () => {
    expect(shownRecord(server, 200, local(100, true))).toBe(typed);
  });

  it('a confirmed one wins only over an older read', () => {
    expect(shownRecord(server, 200, local(300, false))).toBe(typed);
    expect(shownRecord(server, 200, local(100, false))).toBe(server);
    expect(shownRecord(null, 200, local(100, false))).toBe(typed);
  });
});
