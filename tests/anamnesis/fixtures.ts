import type { Question } from '@/services/endpoints/student';

export const question = (key: string, extra: Partial<Question> = {}): Question => ({
  key,
  label: key,
  type: 'single',
  options: [
    { value: 'sim', label: 'Sim', group: '' },
    { value: 'nao', label: 'Não', group: '' },
  ],
  required: true,
  student_required: false,
  help_text: null,
  show_if: null,
  section: '',
  min: null,
  max: null,
  ...extra,
});

export const QUESTIONS: Question[] = [
  question('availability_per_week', { type: 'integer', options: [], label: 'Dias por semana' }),
  question('has_health_condition', { label: 'Tem condição?', student_required: true }),
  question('health_conditions', {
    label: 'Quais condições?',
    type: 'multi',
    student_required: true,
    show_if: ['has_health_condition', ['sim']],
    options: [
      { value: 'diabetes', label: 'Diabetes', group: '' },
      { value: 'outra', label: 'Outra', group: '' },
    ],
  }),
  question('health_condition_other', { label: 'Qual outra?', type: 'text', options: [], required: false, show_if: ['health_conditions', ['outra']] }),
  question('has_pain', { label: 'Sente dor?', student_required: true }),
  question('red_flags', {
    label: 'Sinais de alerta',
    type: 'multi',
    required: false,
    show_if: ['has_pain', ['sim']],
    options: [{ value: 'trauma', label: 'Dor depois de trauma', group: '' }],
  }),
  question('parq_1', { label: 'Problema de coração?', student_required: true, section: 'parq' }),
];
