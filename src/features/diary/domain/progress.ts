import { monthName } from '@/features/diary/domain/calendar';
import { topLoad } from '@/features/diary/domain/loads';

/** A load of one session, as registered (`""` is bodyweight). */
export type ProgressEntry = { date: string; weight: string };

export type ProgressPoint = {
  date: string;
  text: string;
  /** Length of its bar against the larger load, 0 to 1; null when the two cannot be compared. */
  share: number | null;
};

export type ExerciseProgress = {
  /** The first and the last record, or the only one (PROG-01, PROG-05). */
  points: ProgressPoint[];
  /** The conclusion in words, null when a load is not a weight (PROG-07). */
  verdict: string | null;
  /** null without two comparable records. */
  trend: 'up' | 'same' | 'down' | null;
};

const decimal = (value: number) => String(value).replace('.', ',');

/** Bodyweight counts as 0 kg; null when the text is not a weight. A pyramid counts its highest load. */
function kilos(weight: string): number | null {
  return weight.trim() === '' ? 0 : topLoad(weight);
}

function describe(weight: string): string {
  const text = weight.trim();
  if (text === '') return 'Peso corporal';
  return topLoad(text) === null ? text : `${text.replace(/\s*kg$/i, '').replaceAll('.', ',')} kg`;
}

/** Compares the first and the last record of an exercise; `entries` come oldest first. */
export function compareProgress(entries: readonly ProgressEntry[]): ExerciseProgress {
  const ends = entries.length > 1 ? [entries[0], entries[entries.length - 1]] : entries.slice(0, 1);
  const values = ends.map((entry) => kilos(entry.weight));
  const comparable = values.every((value) => value !== null);
  const max = comparable ? Math.max(...(values as number[])) : 0;
  const points = ends.map((entry, index) => {
    const value = values[index];
    return { date: entry.date, text: describe(entry.weight), share: comparable && value ? value / max : null };
  });

  if (ends.length < 2) return { points, verdict: 'Primeiro registro', trend: null };
  if (!comparable) return { points, verdict: null, trend: null };
  const [first, last] = values as number[];
  const difference = Number((last - first).toFixed(2));
  if (difference === 0) return { points, verdict: '= Sem aumento', trend: 'same' };
  if (difference < 0) return { points, verdict: `▼ Sem aumento (${decimal(-difference)} kg a menos)`, trend: 'down' };
  const percent = first > 0 ? ` (+${decimal(Number(((difference / first) * 100).toFixed(1)))}%)` : '';
  return { points, verdict: `▲ Aumentou ${decimal(difference)} kg${percent}`, trend: 'up' };
}

/** "2 de 3 exercícios com aumento", null when none can be compared (PROG-08). */
export function summarizeProgress(progress: readonly ExerciseProgress[]): string | null {
  const compared = progress.filter((item) => item.trend !== null);
  if (compared.length === 0) return null;
  const up = compared.filter((item) => item.trend === 'up').length;
  return `${up} de ${compared.length} ${compared.length === 1 ? 'exercício' : 'exercícios'} com aumento`;
}

const spokenDate = (iso: string) => `${Number(iso.slice(8, 10))} de ${monthName(Number(iso.slice(5, 7))).toLowerCase()}`;

/** The whole card as one sentence for the screen reader, without the symbols (PROG-10). */
export function spokenProgress(name: string, { points, verdict }: ExerciseProgress): string {
  const [first, last] = points;
  const loads = last
    ? `De ${first.text} em ${spokenDate(first.date)} para ${last.text} em ${spokenDate(last.date)}`
    : `${first.text} em ${spokenDate(first.date)}`;
  return [name, loads, verdict?.replace(/^[▲▼=] /, '')].filter(Boolean).join('. ');
}
