import { buildPayload } from '@/features/training/domain/payload';

const pyramid = { id: 11, planned_sets: 3, planned_reps: '15-12-10' };
const single = { id: 12, planned_sets: 4, planned_reps: '12' };

describe('buildPayload (TRAIN-13)', () => {
  it('joins a pyramid with - and appends kg', () => {
    expect(buildPayload(5, pyramid, ['40', '42.5', '45'], [true, true, true]).actual_weight).toBe('40-42.5-45kg');
  });

  it('SINGLE-08: sends a single value without unit when every set has the same load', () => {
    expect(buildPayload(5, single, ['40', '40', '40', '40'], [true, true, true, true]).actual_weight).toBe('40');
    expect(buildPayload(5, single, ['40'], [true]).actual_weight).toBe('40');
  });

  it('SETROW-06: a load that differs between sets is sent joined, like a pyramid', () => {
    expect(buildPayload(5, single, ['30', '32.5', '32.5', '32.5'], []).actual_weight).toBe('30-32.5-32.5-32.5kg');
  });

  it('SETROW-06: an empty set takes the load above it, so a typed first load fills the others', () => {
    expect(buildPayload(5, single, ['40', '', '', ''], []).actual_weight).toBe('40');
    expect(buildPayload(5, single, ['40', '', '45', ''], []).actual_weight).toBe('40-40-45-45kg');
  });

  it('UXS-41: in a pyramid an empty step is bodyweight, sent as 0, and is not filled from above', () => {
    const pyramid = { id: 3, planned_sets: 4, planned_reps: '15-12-10-8' };
    expect(buildPayload(5, pyramid, ['40', '', '50', ''], []).actual_weight).toBe('40-0-50-0kg');
    expect(buildPayload(5, pyramid, ['', '', '', ''], []).actual_weight).toBe('');
  });

  it('SETROW-06: a bodyweight set before a load is sent as 0', () => {
    expect(buildPayload(5, single, ['', '10', '10', '10'], []).actual_weight).toBe('0-10-10-10kg');
  });

  it('sends an empty string when there is no load', () => {
    expect(buildPayload(5, single, [''], [true]).actual_weight).toBe('');
    expect(buildPayload(5, single, [], [true]).actual_weight).toBe('');
  });

  it('sends an empty string, never "--kg", for a pyramid with empty entries', () => {
    expect(buildPayload(5, pyramid, ['', '', ''], [false, false, false]).actual_weight).toBe('');
  });

  it('SETROW-06: a pyramid with equal loads still joins them', () => {
    expect(buildPayload(5, pyramid, ['40', '40', '40'], [true, false, false]).actual_weight).toBe('40-40-40kg');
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
