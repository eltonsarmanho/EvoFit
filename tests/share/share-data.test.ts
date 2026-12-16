import {
  PHRASES,
  describeArt,
  firstName,
  heroStat,
  longShareDate,
  phraseFor,
  stats,
  subtitle,
  watchStats,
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

  it('SHARE-19: describes the art in words', () => {
    expect(longShareDate('2026-12-16')).toBe('16 de dezembro de 2026');
    expect(describeArt(watched, 'Marina')).toBe(
      'Arte do treino concluído da EvoFit, Peito e tríceps, 16 de dezembro de 2026, 7 exercícios, 24 séries, ' +
        '3 cargas subiram, 52 minutos, 386 kcal, Zona 3 moderada, Peito · Tríceps · Ombros, Marina',
    );
  });
});
