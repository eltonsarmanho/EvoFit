import { monthName } from '@/features/diary/domain/calendar';
import { zoneName } from '@/features/evolution/domain/copy';

/** What a watch measured in the strength activity of the date. A missing value is null, never zero. */
export type WatchData = {
  minutes: number | null;
  calories: number | null;
  /** The zone of the whole session, 0 to 5, as the Diário shows it. There is no time per zone. */
  zone: number | null;
};

/** What the art may show. There is no load, heart rate, effort, note or volume here on purpose (SHARE-15). */
export type ShareData = {
  studentName: string | null;
  /** YYYY-MM-DD */
  date: string;
  trainingName: string;
  exerciseCount: number;
  setCount: number | null;
  muscleGroups: string[];
  /** Exercises whose top load passed the previous session of the cycle. */
  loadIncreases: number | null;
  /** Position of the workout in its week, Sunday to Saturday. */
  weekPosition: number | null;
  /** Duration, calories and zone only ever come from here. */
  watch: WatchData | null;
  /** Only on a free workout, which has no exercises. */
  activities: string[] | null;
};

export type ShareModel = 'performance' | 'achievement' | 'minimal';
export type ShareFormat = 'story' | 'feed';

export const MODELS = [
  { id: 'achievement', label: 'Conquista' },
  { id: 'performance', label: 'Performance' },
  { id: 'minimal', label: 'Minimalista' },
] as const;

export const FORMATS = [
  { id: 'story', label: 'Stories 9:16' },
  { id: 'feed', label: 'Feed 1:1' },
] as const;

/** The art is drawn on a 360 wide canvas and exported at three times that: 1080 × 1920 or 1080 × 1080. */
export const CANVAS_WIDTH = 360;
export const CANVAS_HEIGHT: Record<ShareFormat, number> = { story: 640, feed: 360 };

/** Short lines that claim nothing about performance, the serious ones and the ones made for social networks. */
export const PHRASES = [
  'Constância constrói.',
  'Mais um na conta.',
  'Você apareceu. Isso conta.',
  'Disciplina em movimento.',
  'Treino feito, meta mais perto.',
  'Um dia de cada vez.',
  'Hoje foi pela disciplina.',
  'Treino pago.',
  'O sofá que lute.',
  'A preguiça perdeu hoje.',
  'Fui sem vontade. Fiz mesmo assim.',
  'Cheguei, treinei, postei.',
  'Amanhã eu reclamo da dor.',
  'Menos desculpa, mais série.',
  'Tá pago. Pode cobrar o shape.',
] as const;

/** The same date always starts on the same phrase. `turn` counts the taps on "Trocar frase". */
export function phraseFor(date: string, turn = 0): string {
  const seed = [...date].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return PHRASES[(seed + turn) % PHRASES.length];
}

/** `2026-12-16` is "16 de dezembro de 2026". */
export function longShareDate(date: string): string {
  const [year, month, day] = date.split('-').map(Number);
  return `${day} de ${monthName(month).toLowerCase()} de ${year}`;
}

/**
 * The size for the length of the training name, from a short one to the 255 characters the server takes: the name
 * always wraps, so the art gives it less height per line instead of cutting it (SHARE-18).
 */
export function byNameLength(name: string, sizes: readonly [number, number, number, number, number]): number {
  const tier = [24, 45, 90, 150].findIndex((limit) => name.length <= limit);
  return sizes[tier === -1 ? 4 : tier];
}

export function firstName(name: string | null): string | null {
  return name?.trim().split(/\s+/)[0] || null;
}

const plural = (count: number, one: string, many: string) => (count === 1 ? one : many);

export type Stat = { key: string; value: string; label: string; up?: boolean };

export function heroStat(data: ShareData): Stat | null {
  // A free workout has no exercises to count, and its minutes come from the watch block.
  if (data.activities) return null;
  return { key: 'hero', value: String(data.exerciseCount), label: plural(data.exerciseCount, 'exercício', 'exercícios') };
}

/** The other numbers, in the order they matter. A missing or zero value has no block at all (SHARE-13). */
export function stats(data: ShareData): Stat[] {
  const list: (Stat | null)[] = [
    data.setCount ? { key: 'sets', value: String(data.setCount), label: plural(data.setCount, 'série', 'séries') } : null,
    data.loadIncreases
      ? {
          key: 'loads',
          value: String(data.loadIncreases),
          label: plural(data.loadIncreases, 'carga subiu', 'cargas subiram'),
          up: true,
        }
      : null,
    data.weekPosition ? { key: 'week', value: `${data.weekPosition}º`, label: 'treino da semana' } : null,
  ];
  // With the watch on the art only the two that stand out stay, so nothing gets crowded.
  return list.filter((stat): stat is Stat => stat !== null).slice(0, data.watch ? 2 : 3);
}

/** What the watch adds to the art: the time, the calories and the zone, each only when it exists. */
export function watchStats({ minutes, calories, zone }: WatchData): Stat[] {
  const cell = (key: string, value: number | null, label: string): Stat | null =>
    value ? { key, value: String(Math.round(value)), label } : null;
  return [
    cell('minutes', minutes, minutes === 1 ? 'minuto' : 'minutos'),
    cell('calories', calories, 'kcal'),
    zone != null ? { key: 'zone', value: `Zona ${zone}`, label: zoneName(zone).toLowerCase() } : null,
  ].filter((stat): stat is Stat => stat !== null);
}

const MAX_TAGS = 4;

/** "Peito · Tríceps · Ombros +2", or the activities of a free workout. Null when there is nothing to say. */
export function subtitle(data: ShareData): string | null {
  const tags = data.activities ?? data.muscleGroups;
  if (tags.length === 0) return null;
  const rest = tags.length - MAX_TAGS;
  return `${tags.slice(0, MAX_TAGS).join(' · ')}${rest > 0 ? ` +${rest}` : ''}`;
}

/** The pill of Conquista: a load that went up is the thing worth showing off, then the week. */
export function highlight(data: ShareData): Stat | null {
  const numbers = stats(data);
  return numbers.find((stat) => stat.key === 'loads') ?? numbers.find((stat) => stat.key === 'week') ?? numbers[0] ?? null;
}

/** The row of numbers of Minimalista: at most three, without the loads. */
export function minimalNumbers(data: ShareData): Stat[] {
  const hero = heroStat(data);
  return [...(hero ? [hero] : []), ...stats(data).filter((stat) => stat.key !== 'loads')].slice(0, 3);
}

type Drawn = { model: ShareModel; format: ShareFormat; name: string | null; phrase: string };

/** The text alternative: what that model draws in that format, and nothing the student hid (SHARE-19). */
export function describeArt(data: ShareData, { model, format, name, phrase }: Drawn): string {
  const hero = heroStat(data);
  const numbers = {
    achievement: [hero, format === 'feed' && data.watch ? null : highlight(data)],
    performance: [hero, ...stats(data)],
    minimal: minimalNumbers(data),
  }[model];
  return [
    'Arte do treino concluído da EvoFit',
    model === 'achievement' ? phrase.replace(/\.$/, '') : null,
    data.trainingName,
    longShareDate(data.date),
    ...numbers.map((stat) => stat && `${stat.value} ${stat.label}`),
    ...(data.watch ? watchStats(data.watch).map((stat) => `${stat.value} ${stat.label}`) : []),
    // Only Performance lists the muscle groups, and every model lists the activities of a free workout.
    model === 'performance' || data.activities ? subtitle(data) : null,
    name,
  ]
    .filter(Boolean)
    .join(', ');
}
