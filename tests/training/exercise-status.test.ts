import { exerciseStatus } from '@/features/training/domain/exercise-status';

const draft = (saved_version: number, dirty: number, concluded_version = saved_version) => ({
  saved_version,
  dirty,
  concluded_version,
});

describe('exerciseStatus (TRAIN-27)', () => {
  it.each(['pending', 'sending', 'attention'] as const)('an outbox row decides: %s', (status) => {
    expect(exerciseStatus({ outboxRow: { status }, draft: draft(0, 0, 1) })).toBe(status);
    expect(exerciseStatus({ outboxRow: { status }, draft: null })).toBe(status);
  });

  it('the outbox row wins over a previous confirmation and over dirty', () => {
    expect(exerciseStatus({ outboxRow: { status: 'pending' }, draft: draft(2, 0, 3) })).toBe('pending');
    expect(exerciseStatus({ outboxRow: { status: 'sending' }, draft: draft(2, 1, 3) })).toBe('sending');
  });

  it('without an outbox row, saved_version > 0 and dirty = 0 is saved', () => {
    expect(exerciseStatus({ outboxRow: null, draft: draft(1, 0) })).toBe('saved');
  });

  it('without an outbox row and without a draft or confirmation it is not done', () => {
    expect(exerciseStatus({ outboxRow: null, draft: null })).toBe('not_done');
    expect(exerciseStatus({ outboxRow: null, draft: draft(0, 0, 0) })).toBe('not_done');
  });

  it('dirty = 1 over a saved exercise is not_done, never saved (TRAIN-15)', () => {
    expect(exerciseStatus({ outboxRow: null, draft: draft(1, 1) })).toBe('not_done');
  });

  it('a concluded draft without server confirmation is never saved', () => {
    expect(exerciseStatus({ outboxRow: null, draft: draft(0, 0, 1) })).toBe('not_done');
    expect(exerciseStatus({ outboxRow: null, draft: draft(0, 1, 1) })).toBe('not_done');
  });
});
