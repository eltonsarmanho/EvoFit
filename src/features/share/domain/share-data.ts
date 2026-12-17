import { monthName } from '@/features/diary/domain/calendar';
import { zoneName } from '@/features/evolution/domain/copy';

/** What a watch measured in the activity of the date. A missing value is null, never zero. */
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

const HEADLINE_MAX = 40;
/** What the art lists of a name, of the muscle groups or of the activities: the rest is counted. */
const MAX_ITEMS = 3;
// A comma, a plus or a slash before a digit is part of a number. "A/B" is one name, and a lone letter before a
// slash is an abbreviation ("p/", "c/").
const SEPARATORS = /\s*(?:[;|·]|[,+](?!\d)|(?<!(?:^|\s)[^\s/])\/(?!\s*\d)(?=\s*[^\s/]{2})| - | e | & )\s*/i;

/**
 * The training name as the art shows it, so it stays large and clean (SHARE-18): whole up to 40 characters, then its
 * first items and how many are left, or cut at a word when the name is not a list.
 */
export function headline(name: string): string {
  const whole = name.trim();
  if (whole.length <= HEADLINE_MAX) return whole;
  // What is in parentheses is detail: without it the name may already fit.
  // Innermost first, so nested ones leave whole. Then one that was never closed.
  let text = whole;
  for (let before = ''; before !== text; ) {
    before = text;
    text = text.replace(/\s*\([^()]*\)/g, '');
  }
  text = text.replace(/\s*\(.*$/, '').trim() || whole;
  if (text.length <= HEADLINE_MAX) return text;

  const items = text.split(SEPARATORS).filter(Boolean);
  for (let count = Math.min(MAX_ITEMS, items.length - 1); count > 0; count--) {
    const short = `${items.slice(0, count).join(', ')} +${items.length - count}`;
    if (short.length <= HEADLINE_MAX) return short;
  }

  const cut = text.slice(0, HEADLINE_MAX - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > 0 ? cut.slice(0, space) : cut).replace(/(?:\s[^\s/]\/|[\s,;:.+\/-])+$/, '')}…`;
}

const WIDE = /[A-ZÀ-ÖØ-Þmw]/;

/**
 * Two sizes are enough, since the name the art shows never passes 40 characters. What counts is the room it takes:
 * a capital, an "m" or a "w" is about half as wide again.
 */
export function byNameLength(name: string, [short, long]: readonly [number, number]): number {
  const room = [...name].reduce((sum, char) => sum + (WIDE.test(char) ? 1.4 : 1), 0);
  return room <= 24 ? short : long;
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

/** The first three of a list and how many are left (SHARE-27). Null when it is empty. */
export function mainItems(list: string[]): string | null {
  if (list.length === 0) return null;
  const rest = list.length - MAX_ITEMS;
  return `${list.slice(0, MAX_ITEMS).join(' · ')}${rest > 0 ? ` +${rest}` : ''}`;
}

/** "Peito · Tríceps · Ombros +2", or the activities of a free workout. Null when there is nothing to say. */
export function subtitle(data: ShareData): string | null {
  return mainItems(data.activities ?? data.muscleGroups);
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
