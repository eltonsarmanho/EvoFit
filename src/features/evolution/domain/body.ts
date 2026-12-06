import type { BodyHistory, Measurement, MeasurementRequest } from '@/services/endpoints/body-composition';

import { formatBrDate } from '@/features/training/domain/dates';

import { formatDate, formatNumber } from './format';

/** Latest first, `id` descending on the same date; the order of the response is never assumed (EVO-11). */
export function sortMeasurements(measurements: Measurement[]): Measurement[] {
  return [...measurements].sort(
    (a, b) => b.measurement_date.localeCompare(a.measurement_date) || b.id - a.id,
  );
}

export type WeightPoint = { id: number; date: string; value: number };

/** Weight over time, oldest first; a measurement without weight stays out of the chart (EVO-11). */
export function weightSeries(measurements: Measurement[]): WeightPoint[] {
  return sortMeasurements(measurements)
    .reverse()
    .flatMap((m) =>
      m.weight === null || m.weight === undefined ? [] : [{ id: m.id, date: m.measurement_date, value: m.weight }],
    );
}

/** Screen reader text of the weight chart: period, extremes and last value (EVO-07). `series` is oldest first. */
export function weightSummary(series: WeightPoint[]): string {
  if (series.length === 0) return 'Peso: sem medições.';
  const first = series[0];
  const last = series[series.length - 1];
  const kg = (value: number) => `${formatNumber(value)} kg`;
  if (series.length === 1) return `Peso em ${formatDate(first.date)}: ${kg(first.value)}.`;
  const values = series.map((p) => p.value);
  return (
    `Peso de ${formatDate(first.date)} a ${formatDate(last.date)}: mínimo ${kg(Math.min(...values))}, ` +
    `máximo ${kg(Math.max(...values))}, último ${kg(last.value)}.`
  );
}

/** `+1,5 kg`, `−2,0 kg` (U+2212) or `sem variação`; `null` when the server has no change (EVO-08). */
export function weightChangeText(change: number | null | undefined): string | null {
  if (change === null || change === undefined) return null;
  const text = formatNumber(Math.abs(change));
  if (Number(text.replace(',', '.')) === 0) return 'sem variação';
  return `${change > 0 ? '+' : '−'}${text} kg`;
}

const TREND_TEXT: Record<NonNullable<BodyHistory['weight_trend']>, string> = {
  up: 'subindo',
  down: 'descendo',
  stable: 'estável',
};

export function trendText(trend: BodyHistory['weight_trend']): string | null {
  return trend === null ? null : TREND_TEXT[trend];
}

/** Screen reader label of a list row: the date and every value present (EVO-09). */
export function measurementLabel(m: Measurement): string {
  const parts = [
    m.weight != null && `peso ${formatNumber(m.weight)} kg`,
    m.body_fat_percentage != null && `gordura ${formatNumber(m.body_fat_percentage)}%`,
    m.muscle_mass != null && `massa muscular ${formatNumber(m.muscle_mass)} kg`,
    m.waist_circumference != null && `cintura ${formatNumber(m.waist_circumference)} cm`,
  ].filter(Boolean);
  return `Medição de ${formatBrDate(m.measurement_date)}: ${parts.length > 0 ? parts.join(', ') : 'sem valores'}.`;
}

export type MeasurementInput = { date: string; weight: string; bodyFat: string; waist: string };
export type MeasurementErrors = Partial<Record<keyof MeasurementInput, string>>;

const NUMBER = /^-?\d+(?:[.,]\d+)?$/;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Decimal comma or dot; anything that is not a plain number is `NaN`. */
function toNumber(text: string): number {
  return NUMBER.test(text) ? Number(text.replace(',', '.')) : Number.NaN;
}

function isRealDate(text: string): boolean {
  const match = ISO_DATE.exec(text);
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

/**
 * Checks the form before it is sent (EVO-13): errors per field, in text, and the numeric payload only when
 * there are none. `today` is `YYYY-MM-DD`; an empty optional field is left out of the payload.
 */
export function validateMeasurement(
  input: MeasurementInput,
  today: string,
): { errors: MeasurementErrors; payload: MeasurementRequest | null } {
  const errors: MeasurementErrors = {};
  const date = input.date.trim();
  if (!isRealDate(date)) errors.date = 'Informe uma data válida.';
  else if (date > today) errors.date = 'A data não pode ser futura.';

  const weightText = input.weight.trim();
  const weight = toNumber(weightText);
  if (weightText === '') errors.weight = 'Informe o peso.';
  else if (Number.isNaN(weight)) errors.weight = 'Peso inválido.';
  else if (weight <= 0 || weight > 500) errors.weight = 'O peso deve ser maior que 0 e até 500 kg.';

  const fatText = input.bodyFat.trim();
  const fat = fatText === '' ? undefined : toNumber(fatText);
  if (fat !== undefined && Number.isNaN(fat)) errors.bodyFat = 'Gordura inválida.';
  else if (fat !== undefined && (fat < 0 || fat > 100)) errors.bodyFat = 'A gordura deve ficar entre 0 e 100%.';

  const waistText = input.waist.trim();
  const waist = waistText === '' ? undefined : toNumber(waistText);
  if (waist !== undefined && Number.isNaN(waist)) errors.waist = 'Cintura inválida.';
  else if (waist !== undefined && (waist < 0 || waist > 300)) errors.waist = 'A cintura deve ficar entre 0 e 300 cm.';

  if (Object.keys(errors).length > 0) return { errors, payload: null };
  const payload: MeasurementRequest = { measurement_date: date, weight };
  if (fat !== undefined) payload.body_fat_percentage = fat;
  if (waist !== undefined) payload.waist_circumference = waist;
  return { errors, payload };
}
