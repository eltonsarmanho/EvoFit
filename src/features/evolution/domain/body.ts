import type {
  BioApiField,
  BodyHistory,
  Measurement,
  MeasurementPatch,
  MeasurementRequest,
} from '@/services/endpoints/body-composition';

import { formatBrDate } from '@/features/training/domain/dates';

import { formatDate, formatNumber } from './format';

/** Latest first, `id` descending on the same date; the order of the response is never assumed (EVO-11). */
export function sortMeasurements(measurements: Measurement[]): Measurement[] {
  return [...measurements].sort(
    (a, b) => b.measurement_date.localeCompare(a.measurement_date) || b.id - a.id,
  );
}

export type SeriesPoint = { id: number; date: string; value: number };

/** A value over time, oldest first; a measurement without it stays out of the chart (EVO-11). */
function seriesOf(measurements: Measurement[], field: 'weight' | 'body_fat_percentage'): SeriesPoint[] {
  return sortMeasurements(measurements)
    .reverse()
    .flatMap((m) => {
      const value = m[field];
      return value === null || value === undefined ? [] : [{ id: m.id, date: m.measurement_date, value }];
    });
}

export const weightSeries = (measurements: Measurement[]) => seriesOf(measurements, 'weight');
export const fatSeries = (measurements: Measurement[]) => seriesOf(measurements, 'body_fat_percentage');

/** Screen reader text of a chart: period, extremes and last value (EVO-07). `series` is oldest first. */
export function seriesSummary(name: string, suffix: string, series: SeriesPoint[]): string {
  if (series.length === 0) return `${name}: sem medições.`;
  const first = series[0];
  const last = series[series.length - 1];
  const written = (value: number) => `${formatNumber(value)}${suffix}`;
  if (series.length === 1) return `${name} em ${formatDate(first.date)}: ${written(first.value)}.`;
  const values = series.map((p) => p.value);
  return (
    `${name} de ${formatDate(first.date)} a ${formatDate(last.date)}: mínimo ${written(Math.min(...values))}, ` +
    `máximo ${written(Math.max(...values))}, último ${written(last.value)}.`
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

/**
 * The history after a change the server confirmed, before (or without) the reload: the row is replaced, or removed
 * when `patch` is `null` (ECL-10, ECL-12). The server's summary described the old list, so when weights or dates
 * moved it is left blank instead of recomputed here; the screen then shows the latest weight of the list.
 */
export function applyChange(history: BodyHistory, id: number, patch: MeasurementPatch | null): BodyHistory {
  const measurements =
    patch === null
      ? history.measurements.filter((m) => m.id !== id)
      : history.measurements.map((m) => (m.id === id ? { ...m, ...patch } : m));
  const next = { ...history, measurements, total: history.total - (history.measurements.length - measurements.length) };
  if (patch !== null && patch.weight === undefined && patch.measurement_date === undefined) return next;
  return { ...next, latest_weight: null, weight_change: null, weight_trend: null };
}

/** The fields of "Bioimpedância", in the order of the form, with the limits of the server (BIOA-02, BIOA-03). */
export const BIO_FIELDS = [
  { key: 'fatMass', api: 'fat_mass', label: 'Massa de gordura (kg)', max: 500 },
  { key: 'visceralFat', api: 'visceral_fat', label: 'Gordura visceral (nível)', max: 60 },
  { key: 'metabolism', api: 'resting_metabolism_kcal', label: 'Metabolismo de repouso (kcal)', max: 10000 },
  { key: 'skeletalPercent', api: 'skeletal_muscle_percentage', label: 'Músculo esquelético (%)', max: 100 },
  { key: 'skeletalMass', api: 'skeletal_muscle_mass', label: 'Massa muscular esquelética (kg)', max: 500 },
  { key: 'bmi', api: 'bmi', label: 'IMC (kg/m²)', max: 200 },
  { key: 'fatFreeMass', api: 'fat_free_mass', label: 'Massa livre de gordura (kg)', max: 500 },
  { key: 'boneMass', api: 'bone_mass', label: 'Massa óssea (kg)', max: 50 },
  { key: 'water', api: 'body_water_percentage', label: 'Água corporal (%)', max: 100 },
] as const satisfies readonly { key: string; api: BioApiField; label: string; max: number }[];

export type BioKey = (typeof BIO_FIELDS)[number]['key'];
export type MeasurementInput = { date: string; weight: string; bodyFat: string; waist: string } & Partial<
  Record<BioKey, string>
>;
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

  const bio: Partial<Record<BioApiField, number>> = {};
  for (const { key, api, max } of BIO_FIELDS) {
    const text = (input[key] ?? '').trim();
    if (text === '') continue;
    const value = toNumber(text);
    if (Number.isNaN(value)) errors[key] = 'Valor inválido.';
    else if (value < 0 || value > max) errors[key] = `O valor deve ficar entre 0 e ${max}.`;
    else bio[api] = value;
  }

  if (Object.keys(errors).length > 0) return { errors, payload: null };
  const payload: MeasurementRequest = { measurement_date: date, weight, ...bio };
  if (fat !== undefined) payload.body_fat_percentage = fat;
  if (waist !== undefined) payload.waist_circumference = waist;
  return { errors, payload };
}

/** A stored number as the form shows it: pt-BR decimal comma, at most two decimals, `null` empty (ECL-08). */
const asText = (value: number | null | undefined) =>
  value == null ? '' : String(Math.round(value * 100) / 100).replace('.', ',');

/** The edit form of a measurement, filled with what is stored (ECL-08). */
export function editInitial(measurement: Measurement): MeasurementInput {
  const bio: Partial<Record<BioKey, string>> = {};
  for (const { key, api } of BIO_FIELDS) if (measurement[api] != null) bio[key] = asText(measurement[api]);
  return {
    ...bio,
    date: measurement.measurement_date,
    weight: asText(measurement.weight),
    bodyFat: asText(measurement.body_fat_percentage),
    waist: asText(measurement.waist_circumference),
  };
}

/**
 * Only the fields of a validated form that differ from the stored measurement, or `null` when nothing changed.
 * An optional field the student emptied goes as `null` (the server clears it). A changed weight with the BMI
 * untouched sends `bmi: null` so the server recomputes it instead of keeping a stale one (ECL-10, BIOA-05).
 */
export function measurementPatch(original: Measurement, payload: MeasurementRequest): MeasurementPatch | null {
  const patch: MeasurementPatch = {};
  if (payload.measurement_date !== original.measurement_date) patch.measurement_date = payload.measurement_date;
  if (payload.weight !== original.weight) patch.weight = payload.weight;
  const optional = ['body_fat_percentage', 'waist_circumference', ...BIO_FIELDS.map((field) => field.api)] as const;
  for (const field of optional) {
    const next = payload[field];
    const previous = original[field];
    if (next !== undefined && next !== previous) patch[field] = next;
    else if (next === undefined && previous != null) patch[field] = null;
  }
  if (patch.weight !== undefined && patch.bmi === undefined) patch.bmi = null;
  return Object.keys(patch).length > 0 ? patch : null;
}

/**
 * Checks the edit form with the rules of the new one (EVO-13) and says what would be sent (ECL-09). A field left
 * as it was opened never counts as a change: not when the stored number has more decimals than shown, and not
 * when a record made elsewhere would not pass these rules (no weight, for instance).
 */
export function evaluateEdit(
  original: Measurement,
  input: MeasurementInput,
  today: string,
): { errors: MeasurementErrors; patch: MeasurementPatch | null; changed: boolean } {
  const initial = editInitial(original);
  const kept = (field: keyof MeasurementInput) => (input[field] ?? '').trim() === (initial[field] ?? '');
  const { errors, payload } = validateMeasurement(input, today);
  if (payload === null) {
    const fields = ['date', 'weight', 'bodyFat', 'waist', ...BIO_FIELDS.map((field) => field.key)] as const;
    const changed = fields.some((field) => !kept(field));
    return { errors, patch: null, changed };
  }
  if (kept('weight') && original.weight != null) payload.weight = original.weight;
  if (kept('bodyFat') && original.body_fat_percentage != null) payload.body_fat_percentage = original.body_fat_percentage;
  if (kept('waist') && original.waist_circumference != null) payload.waist_circumference = original.waist_circumference;
  for (const { key, api } of BIO_FIELDS) {
    const stored = original[api];
    if (kept(key) && stored != null) payload[api] = stored;
  }
  const patch = measurementPatch(original, payload);
  return { errors, patch, changed: patch !== null };
}
