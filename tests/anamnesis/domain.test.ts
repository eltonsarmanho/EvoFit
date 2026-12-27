import { answerText, hasRedFlag, integerRange, isVisible, missing, payload, steps } from '@/features/anamnesis/domain';

import { question, QUESTIONS } from './fixtures';

const get = (key: string) => QUESTIONS.find((q) => q.key === key)!;
const shown = (key: string, answers: Record<string, string | string[]>) => isVisible(get(key), QUESTIONS, answers);

it('HFN-05: a conditional question follows the whole chain of answers', () => {
  const answers = { has_health_condition: 'sim', health_conditions: ['outra'] };
  expect(shown('health_condition_other', answers)).toBe(true);
  expect(shown('health_condition_other', { ...answers, has_health_condition: 'nao' })).toBe(false);
  expect(shown('health_conditions', {})).toBe(false);
});

it('HFN-06: asks for the required questions on screen only, and for "Outra" when ticked', () => {
  expect(missing(QUESTIONS, QUESTIONS, { health_condition_other: ' ' })).toEqual([
    'availability_per_week',
    'has_health_condition',
    'has_pain',
    'parq_1',
  ]);
  const answers = { availability_per_week: 3, has_health_condition: 'sim', health_conditions: ['outra'], has_pain: 'nao', parq_1: 'nao' };
  expect(missing(QUESTIONS, QUESTIONS, answers)).toEqual(['health_condition_other']);
});

it('HFN-03: splits the questions into the four steps', () => {
  expect(steps(QUESTIONS).map((step) => step.map((q) => q.key))).toEqual([
    ['availability_per_week'],
    ['has_health_condition', 'health_conditions', 'health_condition_other'],
    ['has_pain', 'red_flags'],
    ['parq_1'],
  ]);
});

it('offers the server range of an integer question, 2 to 6 days without one', () => {
  expect(integerRange(get('availability_per_week'))).toEqual([2, 3, 4, 5, 6]);
  expect(integerRange(question('pain_intensity', { type: 'integer', min: 0, max: 10 }))).toHaveLength(11);
});

it('sends only what is on screen and answered', () => {
  const answers = { has_pain: 'nao', red_flags: ['trauma'], has_health_condition: 'nao', health_condition_other: 'x', pain_region: '' };
  expect(payload(QUESTIONS, answers)).toEqual({ has_pain: 'nao', has_health_condition: 'nao' });
});

it('HFN-04, HFN-07: writes an answer in words and notices a red flag only while there is pain', () => {
  expect(answerText(get('health_conditions'), ['diabetes', 'outra'])).toBe('Diabetes, Outra');
  expect(answerText(get('has_pain'), 'nao')).toBe('Não');
  expect(hasRedFlag({ has_pain: 'sim', red_flags: ['trauma'] })).toBe(true);
  expect(hasRedFlag({ has_pain: 'nao', red_flags: ['trauma'] })).toBe(false);
});
