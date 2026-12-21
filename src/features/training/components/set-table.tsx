import { PyramidSets } from '@/features/training/components/pyramid-sets';
import { SingleLoad } from '@/features/training/components/single-load';
import { isPyramid, type PlannedVolume } from '@/features/training/domain/loads';

export type SetTableProps = {
  exercise: PlannedVolume;
  /** What the entries show: one text per set; an empty text takes the load above it (SETROW-05). */
  loads: string[];
  checked: boolean[];
  /** The load of the last session, one per set, empty where it cannot be told (SETROW-08). */
  previous: string[];
  /** `dd/mm` of the last session, null when unknown (UXS-05). */
  previousDate?: string | null;
  onLoadChange: (index: number, text: string) => void;
  /** The same text for every set, for an exercise that is not a pyramid (SINGLE-03). */
  onLoadAllChange: (text: string) => void;
  onToggle: (index: number) => void;
  /** Only shows: nothing can be typed or ticked (PART-10). */
  disabled?: boolean;
};

/** The sets of an exercise: a pyramid has a load per repetition (SETLAY-10), the others one load for all (SINGLE-01). */
export function SetTable(props: SetTableProps) {
  return isPyramid(props.exercise.planned_reps) ? <PyramidSets {...props} /> : <SingleLoad {...props} />;
}
