import type { Measurement } from '@/services/endpoints/body-composition';

import type { FigureSex } from './figure';
import { formatNumber } from './format';

/**
 * Reference ranges of the body composition figure (BFIG-04). Body fat, skeletal muscle and visceral fat: OMRON VIVA
 * 360+ instruction manual, section of the result classifications. BMI: the WHO cut-offs printed in the same manual.
 * The scale also classifies body water and bone mass, but its manual does not print those limits, so neither has a
 * range here.
 */
export const SOURCES = [
  {
    label: 'OMRON: manual da balança VIVA 360+ (em inglês)',
    url: 'https://omronhealthcare.com/storage/im_en_web.pdf',
  },
  {
    label: 'OMS: sobrepeso e obesidade (em inglês)',
    url: 'https://www.who.int/news-room/fact-sheets/detail/obesity-and-overweight',
  },
] as const;

export const MIN_AGE = 18;
export const MAX_AGE = 80;

/** Where each band after the first starts, for the ages 18–39, 40–59 and 60–80. */
type ByAge = readonly [readonly number[], readonly number[], readonly number[]];

const FAT: Record<'M' | 'F', ByAge> = {
  F: [[21, 33, 39], [23, 34, 40], [24, 36, 42]],
  M: [[8, 20, 25], [11, 22, 28], [13, 25, 30]],
};
const MUSCLE: Record<'M' | 'F', ByAge> = {
  F: [[24.3, 30.4, 35.4], [24.1, 30.2, 35.2], [23.9, 30, 35]],
  M: [[33.3, 39.4, 44.1], [33.1, 39.2, 43.9], [32.9, 39, 43.7]],
};
const VISCERAL = [10, 15] as const;
const BMI = [18.5, 25, 30] as const;

const FOUR = ['Baixo', 'Normal', 'Alto', 'Muito alto'] as const;
const THREE = ['Normal', 'Alto', 'Muito alto'] as const;
const BMI_LABELS = ['Abaixo do peso', 'Normal', 'Sobrepeso', 'Obesidade'] as const;

export type Metric = 'fat' | 'muscle' | 'visceral' | 'bmi';

export type Scale = {
  /** Every band, lowest first. */
  labels: readonly string[];
  /** The band of the value. */
  index: number;
  /** The limits of "Normal" as written on screen. */
  normal: string;
};

/** Completed years on the date of the measurement; `null` without a usable birth date. */
export function ageAt(birthdate: string | null | undefined, date: string): number | null {
  if (!birthdate || !/^\d{4}-\d{2}-\d{2}/.test(birthdate)) return null;
  const years = Number(date.slice(0, 4)) - Number(birthdate.slice(0, 4));
  const age = date.slice(5, 10) < birthdate.slice(5, 10) ? years - 1 : years;
  return age >= 0 ? age : null;
}

const column = (age: number) => (age < 40 ? 0 : age < 60 ? 1 : 2);

/** `null` when the table does not apply: unknown age, an age outside it, or no sex where the table is split. */
export function scaleFor(metric: Metric, value: number, sex: FigureSex, age: number | null): Scale | null {
  if (age === null || age < MIN_AGE) return null;
  // The band follows the number that is read: written the same way, a level with no decimal and the rest with one.
  const shown = Number(value.toFixed(metric === 'visceral' ? 0 : 1));
  const place = (cuts: readonly number[]) => cuts.filter((cut) => shown >= cut).length;

  if (metric === 'bmi') {
    const normal = `${formatNumber(BMI[0])} a ${formatNumber(BMI[1] - 0.1)} kg/m²`;
    return { labels: BMI_LABELS, index: place(BMI), normal };
  }
  if (age > MAX_AGE) return null;
  if (metric === 'visceral') return { labels: THREE, index: place(VISCERAL), normal: `até o nível ${VISCERAL[0] - 1}` };
  if (sex === null) return null;
  const cuts = (metric === 'fat' ? FAT : MUSCLE)[sex][column(age)];
  return { labels: FOUR, index: place(cuts), normal: `${formatNumber(cuts[0])}% a ${formatNumber(cuts[1] - 0.1)}%` };
}

/** 1 in the middle of the normal band of skeletal muscle of a young adult of the same sex, or of both. */
export function muscleSize(percentage: number | null, sex: FigureSex, age: number | null): number {
  if (percentage === null) return 1;
  const middle = (s: 'M' | 'F') => {
    const cuts = MUSCLE[s][column(age ?? MIN_AGE)];
    return (cuts[0] + cuts[1]) / 2;
  };
  const reference = sex ? middle(sex) : (middle('M') + middle('F')) / 2;
  return percentage / reference;
}

/** The share of skeletal muscle the drawing follows: the recorded one, or the recorded mass over the weight. */
export function musclePercentage(m: Measurement): number | null {
  if (has(m.skeletal_muscle_percentage)) return m.skeletal_muscle_percentage;
  return has(m.skeletal_muscle_mass) && has(m.weight) && m.weight > 0 ? (m.skeletal_muscle_mass / m.weight) * 100 : null;
}

export type CompositionView = 'fat' | 'muscle' | 'water';

const has = (value: number | null | undefined): value is number => value !== null && value !== undefined;

/** The views the measurement has numbers for, in the order of the selector. */
export function compositionViews(m: Measurement): CompositionView[] {
  const views: CompositionView[] = [];
  if (has(m.body_fat_percentage) || has(m.visceral_fat)) views.push('fat');
  if (has(m.skeletal_muscle_percentage) || has(m.skeletal_muscle_mass)) views.push('muscle');
  if (has(m.body_water_percentage)) views.push('water');
  return views;
}

/** The newest measurement the figure can be drawn from. `sorted` is latest first. */
export function latestComposition(sorted: Measurement[]): Measurement | null {
  return sorted.find((m) => compositionViews(m).length > 0) ?? null;
}

export type WeightPart = { key: 'fat' | 'muscle' | 'bone' | 'rest'; label: string; kg: number };

/** A mass the scale reported, or the same thing from its share of the weight. */
function mass(kg: number | null | undefined, percentage: number | null | undefined, weight: number): number | null {
  if (has(kg)) return kg;
  return has(percentage) ? (weight * percentage) / 100 : null;
}

/**
 * The weight split into parts that do not overlap: fat, skeletal muscle, bone and what is left. Water is inside all
 * of them, so it is not a part. `null` without fat and muscle, or when the numbers add up to more than the weight.
 */
export function weightParts(m: Measurement): WeightPart[] | null {
  if (!has(m.weight) || m.weight <= 0) return null;
  const fat = mass(m.fat_mass, m.body_fat_percentage, m.weight);
  const muscle = mass(m.skeletal_muscle_mass, m.skeletal_muscle_percentage, m.weight);
  if (fat === null || muscle === null) return null;
  const bone = has(m.bone_mass) ? m.bone_mass : null;
  const rest = m.weight - fat - muscle - (bone ?? 0);
  if (rest < 0) return null;
  const parts: WeightPart[] = [
    { key: 'fat', label: 'Gordura', kg: fat },
    { key: 'muscle', label: 'Músculo esquelético', kg: muscle },
  ];
  if (bone !== null) parts.push({ key: 'bone', label: 'Osso', kg: bone });
  parts.push({ key: 'rest', label: 'Órgãos, pele e o restante', kg: rest });
  return parts;
}
