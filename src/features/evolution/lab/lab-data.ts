/** TEMPORARY design lab (evolution-insights): example data in the shape of the three chart routes. */
import { intensitySchema, loadSeriesSchema, weeklyLoadSchema, type Intensity, type LoadSeries, type WeeklyLoad } from '@/services/endpoints/charts';

import fixtures from './fixtures.json';

export type Reads = { load: LoadSeries; intensity: Intensity; weekly: WeeklyLoad };

export const SCENARIOS = [
  { id: 'regular', label: 'Rotina regular' },
  { id: 'more', label: 'Treinou mais' },
  { id: 'less', label: 'Treinou menos' },
  { id: 'new', label: 'Começando' },
  { id: 'stopped', label: 'Parado' },
  { id: 'empty', label: 'Sem relógio' },
] as const;

export type ScenarioId = (typeof SCENARIOS)[number]['id'];

/** The day the examples were generated for. */
export const EXAMPLE_TODAY = fixtures.today;

export function example(scenario: ScenarioId, days: number): Reads {
  const reads = fixtures.scenarios[scenario][String(days) as '7' | '30' | '90'];
  return {
    load: loadSeriesSchema.parse(reads.load),
    intensity: intensitySchema.parse(reads.intensity),
    weekly: weeklyLoadSchema.parse(reads.weekly),
  };
}
