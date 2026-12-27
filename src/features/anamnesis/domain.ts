import type { Answers, Question } from '@/services/endpoints/student';

/** Pure rules of the form, the same the server applies (`validate_responses` with the student form). */

export const STEP_TITLES = ['Rotina de treino', 'Saúde e lesões', 'Dor hoje', 'PAR-Q e envio'] as const;
export const PARQ_TITLE = 'PAR-Q: prontidão para atividade física';
export const PARQ_CREDIT = 'PAR-Q © Canadian Society for Exercise Physiology. Texto em português usado no Brasil.';
export const CONSENT_TEXT =
  'Autorizo o uso destes dados de saúde pelo meu professor para montar o treino, inclusive com apoio de inteligência artificial.';

/** A conditional question shows only while the one that opens it is shown and has one of the values (HFN-05). */
export function isVisible(question: Question, questions: Question[], answers: Answers): boolean {
  if (question.show_if === null) return true;
  const [parentKey, values] = question.show_if;
  const parent = questions.find((q) => q.key === parentKey);
  if (parent && !isVisible(parent, questions, answers)) return false;
  return [answers[parentKey] ?? []].flat().some((value) => values.includes(String(value)));
}

const isEmpty = (value: Answers[string] | undefined) =>
  value === undefined || (typeof value === 'string' && value.trim() === '') || (Array.isArray(value) && value.length === 0);

/** "Qual outra condição?" is optional by the schema, but the server asks for it when "Outra" is ticked. */
export function isRequired(question: Question, answers: Answers): boolean {
  if (question.key === 'health_condition_other') return true;
  return question.required || question.student_required;
}

/** The required questions on screen that have no answer (HFN-06). */
export function missing(step: Question[], questions: Question[], answers: Answers): string[] {
  return step
    .filter((q) => isVisible(q, questions, answers) && isRequired(q, answers) && isEmpty(answers[q.key]))
    .map((q) => q.key);
}

export function stepOf(question: Question): 0 | 1 | 2 | 3 {
  const { key, section } = question;
  if (section === 'parq') return 3;
  if (key === 'has_pain' || key.startsWith('pain_') || key === 'red_flags') return 2;
  if (key === 'has_health_condition' || key.startsWith('health_') || key === 'injuries') return 1;
  return 0;
}

export const steps = (questions: Question[]): Question[][] =>
  STEP_TITLES.map((_, index) => questions.filter((q) => stepOf(q) === index));

export function integerRange(question: Question): number[] {
  const low = question.max === null ? 2 : (question.min ?? 0);
  const high = question.max ?? 6; // days per week, as the server
  return Array.from({ length: high - low + 1 }, (_, i) => low + i);
}

/** What goes to the server: only what is on screen and answered. */
export function payload(questions: Question[], answers: Answers): Answers {
  return Object.fromEntries(
    questions
      .filter((q) => isVisible(q, questions, answers) && !isEmpty(answers[q.key]))
      .map((q) => [q.key, answers[q.key]]),
  );
}

/** The answer in words, for the read-only view of the last questionnaire (HFN-04). */
export function answerText(question: Question, value: Answers[string]): string {
  const label = (item: string) => question.options.find((o) => o.value === item)?.label ?? item;
  if (Array.isArray(value)) return value.map(label).join(', ');
  return question.type === 'single' ? label(String(value)) : String(value);
}

export const hasRedFlag = (answers: Answers) => !isEmpty(answers.red_flags) && answers.has_pain === 'sim';
