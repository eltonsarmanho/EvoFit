import { describePlan, planLabel } from '@/features/training/domain/structure';

describe('SCHD-03, SCHD-05: describePlan', () => {
  it.each([
    [{ planned_sets: 4, planned_reps: '10-12' }, '4 séries · 10-12 repetições'],
    [{ planned_sets: 1, planned_reps: '1' }, '1 série · 1 repetição'],
    [{ planned_sets: 3, planned_reps: '15-12-10' }, '3 séries · 15-12-10 repetições'],
    [{ planned_sets: 3, planned_reps: null }, '3 séries'],
    [{ planned_sets: null, planned_reps: ' 12 ' }, '12 repetições'],
    [{ planned_sets: 0, planned_reps: '' }, null],
    [{ planned_sets: null, planned_reps: null }, null],
    [{}, null],
  ])('%j is %p', (plan, text) => {
    expect(describePlan(plan)).toBe(text);
  });
});

describe('planLabel', () => {
  it('joins name, group and plan, leaving out what is missing', () => {
    expect(planLabel({ exercise_name: 'Supino', category: 'Peito', planned_sets: 3, planned_reps: '12' })).toBe('Supino, Peito, 3 séries · 12 repetições');
    expect(planLabel({ exercise_name: 'Prancha', category: ' ', planned_sets: null })).toBe('Prancha');
  });
});
