import {
  byNameLength,
  PHRASES,
  describeArt,
  firstName,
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

  it('lists at most four muscle groups and counts the rest', () => {
    expect(subtitle({ ...workout, muscleGroups: ['A', 'B', 'C', 'D', 'E', 'F'] })).toBe('A · B · C · D +2');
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

  it('SHARE-18: picks a smaller size as the name grows, up to the 255 characters of the server', () => {
    const pick = (length: number) => byNameLength('a'.repeat(length), [5, 4, 3, 2, 1]);

    expect([1, 24, 25, 45, 46, 90, 91, 150, 151, 255].map(pick)).toEqual([5, 5, 4, 4, 3, 3, 2, 2, 1, 1]);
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
