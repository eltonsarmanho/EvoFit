import { trainingLine } from '@/features/diary/domain/training-line';
import type { CycleTraining } from '@/services/endpoints/diary';

const training: CycleTraining = {
  template_id: 5,
  name: 'Treino A',
  level: 1,
  frequency: null,
  exercise_count: 8,
  scheduled_count: 3,
  scheduled_dates: [
    { date: '2026-12-02', has_executions: true, completed: true },
    { date: '2026-11-25', has_executions: true, completed: true },
    { date: '2026-12-04', has_executions: true, completed: false },
    { date: '2026-12-09', has_executions: false, completed: false },
  ],
};
const TODAY = '2026-12-04';
const line = (over: Partial<CycleTraining> = {}, zones: [string, string][] = []) =>
  trainingLine({ ...training, ...over }, TODAY, new Map(zones));

describe('UXS-18: the line of a training in a list', () => {
  it('counts the exercises and the days since the last conclusion', () => {
    expect(line()).toBe('8 exercícios · feito há 2 dias');
    expect(line({ exercise_count: 1, scheduled_dates: [{ date: '2026-12-03', has_executions: true, completed: true }] })).toBe(
      '1 exercício · feito há 1 dia',
    );
    expect(line({ scheduled_dates: [{ date: TODAY, has_executions: true, completed: true }] })).toBe('8 exercícios · feito hoje');
  });

  it('adds the zone only when the day of that conclusion has one', () => {
    expect(line({}, [['2026-12-02', 'Zona 3']])).toBe('8 exercícios · feito há 2 dias · Z3 moderada');
    expect(line({}, [['2026-11-25', 'Zona 3']])).toBe('8 exercícios · feito há 2 dias');
    expect(line({}, [['2026-12-02', 'Sem FC']])).toBe('8 exercícios · feito há 2 dias');
  });

  it('says it was never done, and nothing about it without the dates of the server', () => {
    expect(line({ scheduled_dates: [] })).toBe('8 exercícios · ainda não feito');
    expect(line({ scheduled_dates: undefined })).toBe('8 exercícios');
  });

  it('describes the free workout by what it is', () => {
    expect(line({ free: true })).toBe('Você escolhe as atividades');
  });
});
