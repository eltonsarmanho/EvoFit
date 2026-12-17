import {
  byNameLength,
  PHRASES,
  describeArt,
  firstName,
  headline,
  heroStat,
  longShareDate,
  phraseFor,
  stats,
  subtitle,
  watchStats,
  type ShareData,
  type ShareFormat,
  type ShareModel,
} from '@/features/share/domain/share-data';

import { bare, free, watched, workout } from './fixtures';

describe('share art rules', () => {
  it('SHARE-13: a missing or zero value has no block', () => {
    expect(stats(bare)).toEqual([]);
    expect(stats({ ...workout, loadIncreases: 0, setCount: null }).map((s) => s.key)).toEqual(['week']);
    expect(subtitle(bare)).toBeNull();
  });

  it('keeps the two numbers that stand out when the watch is on the art', () => {
    expect(stats(workout).map((s) => s.key)).toEqual(['sets', 'loads', 'week']);
    expect(stats(watched).map((s) => s.key)).toEqual(['sets', 'loads']);
  });

  it('SHARE-21, SHARE-22: the watch gives minutes, kcal and zone, the zone only when measured', () => {
    expect(watchStats(watched.watch!).map((s) => `${s.value} ${s.label}`)).toEqual(['52 minutos', '386 kcal', 'Zona 3 moderada']);
    expect(watchStats({ minutes: 1, calories: null, zone: null }).map((s) => `${s.value} ${s.label}`)).toEqual(['1 minuto']);
  });

  it('SHARE-20: a free workout counts no exercise and lists its activities', () => {
    expect(heroStat(free)).toBeNull();
    expect(subtitle(free)).toBe('Corrida · Alongamento');
  });

  it('SHARE-27: lists the three main muscle groups or activities and counts the rest', () => {
    expect(subtitle({ ...workout, muscleGroups: ['A', 'B', 'C', 'D', 'E', 'F'] })).toBe('A · B · C +3');
    expect(subtitle({ ...free, activities: ['A', 'B', 'C', 'D'] })).toBe('A · B · C +1');
    expect(subtitle({ ...workout, muscleGroups: ['A', 'B', 'C'] })).toBe('A · B · C');
  });

  it('SHARE-12: keeps the first name only', () => {
    expect(firstName('  Marina de Souza ')).toBe('Marina');
    expect(firstName('  ')).toBeNull();
    expect(firstName(null)).toBeNull();
  });

  it('keeps one phrase per date, short enough for the art, and goes through all of them', () => {
    expect(phraseFor('2026-12-16')).toBe(phraseFor('2026-12-16'));
    expect(new Set(PHRASES.map((_, turn) => phraseFor('2026-12-16', turn))).size).toBe(PHRASES.length);
    expect(PHRASES).toEqual(expect.arrayContaining(['Treino pago.', 'Hoje foi pela disciplina.']));
    expect(PHRASES.filter((phrase) => phrase.length > 34)).toEqual([]);
  });

  it.each([
    ['a short name, whole', 'Peito e tríceps', 'Peito e tríceps'],
    ['40 characters, whole', 'Posterior de coxa, glúteos e panturrilha', 'Posterior de coxa, glúteos e panturrilha'],
    [
      'a long list, its first three items',
      'Costas, bíceps, abdômen, lombar, antebraço e alongamento final com mobilidade',
      'Costas, bíceps, abdômen +3',
    ],
    ['items too long for three, fewer', 'Posterior de coxa + Glúteos médios e máximos + Panturrilha', 'Posterior de coxa, Glúteos médios +2'],
    ['a dash and an ampersand split too', 'Treino A - Membros superiores & abdômen profundo', 'Treino A, Membros superiores +1'],
    ['a sentence, cut at a word', 'Treino de adaptação para a primeira semana do ciclo novo', 'Treino de adaptação para a primeira…'],
    ['one huge word, cut', 'M'.repeat(60), `${'M'.repeat(39)}…`],
    ['41 characters, no longer whole', 'Posterior de coxa, glúteos e panturrilhas', 'Posterior de coxa, glúteos +1'],
    ['decimals kept', 'Força máxima com 3 x 12,5 kg no supino reto', 'Força máxima com 3 x 12,5 kg no supino…'],
    ['"A/B" as one name', 'Divisão A/B de força para membros inferiores', 'Divisão A/B de força para membros…'],
    ['a list split by " / "', 'Costas / Bíceps / Abdômen / Lombar / Antebraço', 'Costas, Bíceps, Abdômen +2'],
    ['a list split by "/"', 'Costas/Bíceps/Abdômen/Lombar/Antebraço/Trapézio', 'Costas, Bíceps, Abdômen +3'],
    ['nested parentheses, left out', 'Pernas (quadríceps (vasto) e posterior) e panturrilha completa', 'Pernas e panturrilha completa'],
    ['a parenthesis never closed, left out', 'Membros inferiores (quadríceps, posterior e glúteos', 'Membros inferiores'],
    ['"p/" as a word', 'Adaptação p/ iniciantes com ênfase em core', 'Adaptação p/ iniciantes com ênfase em…'],
    ['"c/" as a word of an item', 'Peito e tríceps c/ drop set e bi-set final', 'Peito, tríceps c/ drop set +1'],
    ['"P/" in capitals', 'TREINO DE FORÇA P/ MEMBROS INFERIORES E GLÚTEOS', 'TREINO DE FORÇA P/ MEMBROS INFERIORES +1'],
    ['no "p/" left hanging at the cut', 'Fortalecimento de base para corrida c/ escada', 'Fortalecimento de base para corrida…'],
    ['no slash left hanging at the cut', 'Fortalecimento de base para corrida de/ rua', 'Fortalecimento de base para corrida…'],
    ['a slash before a number', 'Semana 3/4 de força máxima para membros inferiores', 'Semana 3/4 de força máxima para…'],
    ['what is in parentheses, left out', 'Membros inferiores (quadríceps, posterior, glúteos)', 'Membros inferiores'],
  ])('SHARE-18: the art shows %s', (_, name, shown) => {
    expect(headline(name)).toBe(shown);
  });

  it('SHARE-18: never passes 40 characters, up to the 255 the server takes', () => {
    for (const name of ['Costas, bíceps e abdômen '.repeat(11).slice(0, 255), 'a'.repeat(255), 'ab '.repeat(85), ', '.repeat(127) + 'x']) {
      expect(headline(name).length).toBeLessThanOrEqual(40);
    }
  });

  it('SHARE-18: has a size for one line and one for two', () => {
    expect([1, 24, 25, 40].map((length) => byNameLength('a'.repeat(length), [2, 1]))).toEqual([2, 2, 1, 1]);
    // Capitals take more room: the same 24 characters ask for the smaller size.
    expect(byNameLength('OMBROS E COSTAS COM CORE', [2, 1])).toBe(1);
  });

  it('SHARE-19: describes what each model draws', () => {
    expect(longShareDate('2026-12-16')).toBe('16 de dezembro de 2026');
    const say = (data: ShareData, model: ShareModel, format: ShareFormat = 'story', name: string | null = 'Marina') =>
      describeArt(data, { model, format, name, phrase: 'Treino pago.' }).replace('Arte do treino concluído da EvoFit, ', '');
    const head = 'Peito e tríceps, 16 de dezembro de 2026';
    const watchWords = '52 minutos, 386 kcal, Zona 3 moderada';

    expect(say(watched, 'achievement')).toBe(`Treino pago, ${head}, 7 exercícios, 3 cargas subiram, ${watchWords}, Marina`);
    // The square with the watch has no room for the highlight.
    expect(say(watched, 'achievement', 'feed')).toBe(`Treino pago, ${head}, 7 exercícios, ${watchWords}, Marina`);
    expect(say(watched, 'performance')).toBe(
      `${head}, 7 exercícios, 24 séries, 3 cargas subiram, ${watchWords}, Peito · Tríceps · Ombros, Marina`,
    );
    expect(say(watched, 'minimal')).toBe(`${head}, 7 exercícios, 24 séries, ${watchWords}, Marina`);
    expect(say(workout, 'minimal', 'story', null)).toBe(`${head}, 7 exercícios, 24 séries, 3º treino da semana`);
    for (const model of ['achievement', 'performance', 'minimal'] as const) {
      expect(say(free, model)).toContain('Corrida · Alongamento');
    }
  });
});
