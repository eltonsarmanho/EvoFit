import { topLoad } from '@/features/diary/domain/loads';

/** A load of one session, as registered (`""` is bodyweight). */
export type ProgressEntry = { date: string; weight: string };

/** The groups, in the order the screen shows them (CRG-15). */
export const GROUPS = ['up', 'down', 'same', 'other', 'first'] as const;
export type ProgressGroup = (typeof GROUPS)[number];

export type ExerciseProgress = {
  group: ProgressGroup;
  /** "▲ +25%", "= 0%", "Novo"; null when the loads cannot be compared. */
  badge: string | null;
  /** "8 → 10 kg", or one load when there is nothing to show changing. */
  loads: string;
  /** The best load of the cycle, only when it is above the last one (CRG-13). */
  best: string | null;
  /** The percentage, to order a group; null without one (from bodyweight). */
  percent: number | null;
  /** The difference in kg, to order the ones without a percentage. */
  difference: number;
  /** The row as one sentence, without the name and the symbols (CRG-14). */
  spoken: string;
};

const decimal = (value: number) => String(value).replace('.', ',');

/** Bodyweight counts as 0 kg; null when the text is not a weight. A pyramid counts its highest load. */
function kilos(weight: string): number | null {
  return weight.trim() === '' ? 0 : topLoad(weight);
}

/** The number as registered, with a comma and without the unit. */
const bare = (weight: string) => weight.trim().replace(/\s*kg$/i, '').replaceAll('.', ',');

function describe(weight: string): string {
  const text = weight.trim();
  if (text === '') return 'Peso corporal';
  return topLoad(text) === null ? text : `${bare(text)} kg`;
}

/** Compares the first and the last record of an exercise; `entries` come oldest first. */
export function compareProgress(entries: readonly ProgressEntry[]): ExerciseProgress {
  const from = entries[0].weight;
  const to = entries[entries.length - 1].weight;
  const first = kilos(from);
  const last = kilos(to);
  const values = entries.map((entry) => kilos(entry.weight)).filter((value) => value !== null);
  const top = Math.max(...values);
  const best = last !== null && top > last ? `${decimal(top)} kg` : null;
  const result = (group: ProgressGroup, badge: string | null, loads: string, spoken: string[], percent: number | null = null) => ({
    group,
    badge,
    loads,
    best,
    percent,
    difference: (last ?? 0) - (first ?? 0),
    spoken: [...spoken, best ? `Melhor: ${best}` : null].filter(Boolean).join('. '),
  });

  if (entries.length < 2) return result('first', 'Novo', describe(to), [describe(to), 'Primeiro registro']);

  const both = `De ${describe(from)} para ${describe(to)}`;
  if (first === null || last === null) return result('other', null, `${describe(from)} → ${describe(to)}`, [both, 'Sem comparação']);

  const difference = Number((last - first).toFixed(2));
  if (difference === 0) return result('same', '= 0%', describe(to), [describe(to), 'Sem mudança'], 0);

  // Two weights share one "kg" at the end.
  const change = from.trim() !== '' && to.trim() !== '' ? `${bare(from)} → ${describe(to)}` : `${describe(from)} → ${describe(to)}`;
  const [group, arrow, sign, verb] = difference > 0 ? (['up', '▲', '+', 'Subiu'] as const) : (['down', '▼', '-', 'Caiu'] as const);

  // There is no percentage over zero (CRG-11).
  if (first === 0) return result(group, `${arrow} ${sign}${decimal(difference)} kg`, change, [both, `${verb} ${decimal(difference)} kg`]);

  const percent = (difference / first) * 100;
  const rounded = Math.round(Math.abs(percent));
  const badge = `${arrow} ${rounded === 0 ? '<1%' : `${sign}${rounded}%`}`;
  return result(group, badge, change, [both, `${verb} ${rounded === 0 ? 'menos de 1' : rounded}%`], percent);
}

/** The largest percentage first, the ones in kg after them; a tie keeps the training order (CRG-18). */
export function byChange(a: ExerciseProgress, b: ExerciseProgress): number {
  if (a.percent !== null && b.percent !== null) return b.percent - a.percent;
  if (a.percent !== null) return -1;
  if (b.percent !== null) return 1;
  return a.group === 'up' ? b.difference - a.difference : 0;
}

/** "2 de 3 exercícios subiram", null when none can be compared (CRG-20). */
export function summarizeProgress(progress: readonly ExerciseProgress[]): string | null {
  const compared = progress.filter((item) => item.group === 'up' || item.group === 'down' || item.group === 'same');
  if (compared.length === 0) return null;
  const up = compared.filter((item) => item.group === 'up').length;
  return `${up} de ${compared.length} ${compared.length === 1 ? 'exercício' : 'exercícios'} ${up === 1 || compared.length === 1 ? 'subiu' : 'subiram'}`;
}
