import { freeRecordSchema, type FreeRecord } from '@/services/endpoints/diary';

/** The free workout waits in the drafts and the queue as one item under this id, which no exercise has. */
export const FREE_ITEM_ID = 0;

/** Said where a training would tell its level. */
export const FREE_HINT = 'Você escolhe as atividades';

/**
 * Groups of the ACSM position stand (Garber et al., Med Sci Sports Exerc, 2011), names after the 2024 Adult
 * Compendium of Physical Activities (Herrmann et al., J Sport Health Sci, 2024). Codes are the server's.
 */
export const ACTIVITY_GROUPS = [
  {
    name: 'Força',
    help: 'Exercícios contra uma resistência, para os músculos.',
    activities: [
      ['musculacao', 'Musculação'],
      ['peso_do_corpo', 'Peso do corpo'],
      ['funcional', 'Treino funcional'],
    ],
  },
  {
    name: 'Aeróbico',
    help: 'Movimento contínuo, para o coração e o fôlego.',
    activities: [
      ['caminhada', 'Caminhada'],
      ['corrida', 'Corrida'],
      ['bicicleta', 'Bicicleta'],
      ['natacao', 'Natação'],
      ['eliptico', 'Elíptico'],
      ['remo', 'Remo'],
      ['escada', 'Escada'],
      ['corda', 'Pular corda'],
      ['danca', 'Dança'],
      ['hiit', 'Treino intervalado (HIIT)'],
    ],
  },
  {
    name: 'Flexibilidade',
    help: 'Amplitude dos movimentos.',
    activities: [
      ['alongamento', 'Alongamento'],
      ['mobilidade', 'Mobilidade'],
      ['yoga', 'Yoga'],
    ],
  },
  {
    name: 'Equilíbrio e coordenação',
    help: 'Controle do corpo e postura.',
    activities: [
      ['pilates', 'Pilates'],
      ['tai_chi', 'Tai chi'],
      ['equilibrio', 'Treino de equilíbrio'],
    ],
  },
  {
    name: 'Esportes',
    help: 'Jogos e modalidades. Sem a sua na lista, marque "Outra atividade" e escreva qual foi.',
    activities: [
      ['futebol', 'Futebol'],
      ['volei', 'Vôlei'],
      ['basquete', 'Basquete'],
      ['tenis', 'Tênis ou beach tennis'],
      ['lutas', 'Lutas'],
      ['outra', 'Outra atividade'],
    ],
  },
] as const;

const LABELS = new Map<string, string>(ACTIVITY_GROUPS.flatMap((group) => group.activities.map(([code, label]) => [code, label])));

/** A code the app does not know yet is shown as it came. */
export const activityLabel = (code: string): string => LABELS.get(code) ?? code;

/** Words of the session rating of perceived exertion, 0 to 10 (Foster et al., J Strength Cond Res, 2001). */
export const EFFORT_WORDS = [
  'Repouso',
  'Muito leve',
  'Leve',
  'Moderado',
  'Um pouco forte',
  'Forte',
  'Forte',
  'Muito forte',
  'Muito forte',
  'Quase máximo',
  'Máximo',
] as const;

export const effortText = (effort: number): string => `${effort} de 10, ${EFFORT_WORDS[effort] ?? ''}`;

export const MAX_MINUTES = 600;
export const MAX_NOTE = 500;

export type FreeForm = { activities: string[]; minutes: string; effort: number | null; note: string };

export const EMPTY_FORM: FreeForm = { activities: [], minutes: '', effort: null, note: '' };

export const formOf = (record: FreeRecord): FreeForm => ({
  activities: record.activities,
  minutes: String(record.duration_minutes),
  effort: record.effort,
  note: record.note ?? '',
});

/** The record of a complete form, or in plain words what is missing (FREE-07). */
export function readForm(form: FreeForm): { record: FreeRecord } | { missing: string } {
  const minutes = /^\d+$/.test(form.minutes.trim()) ? Number(form.minutes.trim()) : null;
  const missing = [
    form.activities.length === 0 ? 'marque ao menos uma atividade' : null,
    minutes === null || minutes < 1 || minutes > MAX_MINUTES ? `informe a duração de 1 a ${MAX_MINUTES} minutos` : null,
    form.effort === null ? 'escolha o esforço' : null,
  ].filter((part): part is string => part !== null);
  if (missing.length > 0 || minutes === null || form.effort === null) return { missing: `Para concluir, ${missing.join(', ')}.` };
  return {
    record: { activities: form.activities, duration_minutes: minutes, effort: form.effort, note: form.note.trim() || null },
  };
}

/** What this device holds: the record typed here, when, and whether it still waits for the server. */
export type LocalRecord = { record: FreeRecord | null; updatedAt: number; waiting: boolean };

/** What waits to be sent wins, then what was confirmed after the day was read, then the server. */
export function shownRecord(server: FreeRecord | null, readAt: number, local: LocalRecord): FreeRecord | null {
  if (local.waiting || (local.record && local.updatedAt > readAt)) return local.record;
  return server ?? local.record;
}

/** A stored record that cannot be read counts as none. */
export function parseRecord(text: string | undefined): FreeRecord | null {
  try {
    return text === undefined ? null : freeRecordSchema.parse(JSON.parse(text));
  } catch {
    return null;
  }
}
