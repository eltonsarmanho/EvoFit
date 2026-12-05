import { buildPayload } from '@/features/training/domain/payload';

const pyramid = { id: 11, planned_sets: 3, planned_reps: '15-12-10' };
const single = { id: 12, planned_sets: 4, planned_reps: '12' };

describe('buildPayload (TRAIN-13)', () => {
  it('joins a pyramid with - and appends kg', () => {
    expect(buildPayload(5, pyramid, ['40', '42.5', '45'], [true, true, true]).actual_weight).toBe('40-42.5-45kg');
  });

  it('sends a single value without unit', () => {
    expect(buildPayload(5, single, ['40'], [true, true, true, true]).actual_weight).toBe('40');
  });

  it('sends an empty string when there is no load', () => {
    expect(buildPayload(5, single, [''], [true]).actual_weight).toBe('');
    expect(buildPayload(5, single, [], [true]).actual_weight).toBe('');
  });

  it('sends an empty string, never "--kg", for a pyramid with empty entries', () => {
    expect(buildPayload(5, pyramid, ['', '', ''], [false, false, false]).actual_weight).toBe('');
  });

  it('TRAIN-13: omits blank pyramid sets, keeping the filled ones in order', () => {
    expect(buildPayload(5, pyramid, ['40', '', '45'], [true, false, true]).actual_weight).toBe('40-45kg');
    expect(buildPayload(5, pyramid, ['40', '', ''], [true, false, false]).actual_weight).toBe('40kg');
  });

  it('counts the ticked sets in sets_completed', () => {
    expect(buildPayload(5, pyramid, ['40', '40', '40'], [true, false, true]).sets_completed).toBe(2);
    expect(buildPayload(5, pyramid, ['40', '40', '40'], [false, false, false]).sets_completed).toBe(0);
  });

  it('sends planned_reps as reps_completed, or null', () => {
    expect(buildPayload(5, pyramid, ['1', '2', '3'], []).reps_completed).toBe('15-12-10');
    expect(buildPayload(5, { id: 12, planned_sets: 1, planned_reps: null }, [''], []).reps_completed).toBeNull();
  });

  it('puts schedule_id and exercise_id in the body and notes is always null', () => {
    expect(buildPayload(5, single, ['40'], [true])).toEqual({
      schedule_id: 5,
      exercise_id: 12,
      actual_weight: '40',
      sets_completed: 1,
      reps_completed: '12',
      notes: null,
    });
  });
});
