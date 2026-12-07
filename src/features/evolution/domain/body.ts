import type {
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

/** A stored number as the form shows it: pt-BR decimal comma, at most two decimals, `null` empty (ECL-08). */
const asText = (value: number | null | undefined) =>
  value == null ? '' : String(Math.round(value * 100) / 100).replace('.', ',');

/** The edit form of a measurement, filled with its four fields (ECL-08). */
export function editInitial(measurement: Measurement): MeasurementInput {
  return {
    date: measurement.measurement_date,
    weight: asText(measurement.weight),
    bodyFat: asText(measurement.body_fat_percentage),
    waist: asText(measurement.waist_circumference),
  };
}

/**
 * Only the fields of a validated form that differ from the stored measurement, or `null` when nothing changed.
 * An optional field the student emptied goes as `null` (the server clears it); a changed weight also sends
 * `bmi: null` so the server recomputes the BMI instead of keeping a stale one (ECL-10).
 */
export function measurementPatch(original: Measurement, payload: MeasurementRequest): MeasurementPatch | null {
  const patch: MeasurementPatch = {};
  if (payload.measurement_date !== original.measurement_date) patch.measurement_date = payload.measurement_date;
  if (payload.weight !== original.weight) {
    patch.weight = payload.weight;
    patch.bmi = null;
  }
  const optional = [
    ['body_fat_percentage', payload.body_fat_percentage, original.body_fat_percentage],
    ['waist_circumference', payload.waist_circumference, original.waist_circumference],
  ] as const;
  for (const [field, next, previous] of optional) {
    if (next !== undefined && next !== previous) patch[field] = next;
    else if (next === undefined && previous != null) patch[field] = null;
  }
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
  const kept = (field: keyof MeasurementInput) => input[field].trim() === initial[field];
  const { errors, payload } = validateMeasurement(input, today);
  if (payload === null) {
    const changed = (Object.keys(initial) as (keyof MeasurementInput)[]).some((field) => !kept(field));
    return { errors, patch: null, changed };
  }
  if (kept('weight') && original.weight != null) payload.weight = original.weight;
  if (kept('bodyFat') && original.body_fat_percentage != null) payload.body_fat_percentage = original.body_fat_percentage;
  if (kept('waist') && original.waist_circumference != null) payload.waist_circumference = original.waist_circumference;
  const patch = measurementPatch(original, payload);
  return { errors, patch, changed: patch !== null };
}
