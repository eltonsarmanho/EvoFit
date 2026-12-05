import type { ThemeColors } from '@/theme/tokens';

export type ZoneToken = Extract<keyof ThemeColors, 'zone0' | 'zone1' | 'zone2' | 'zone3' | 'zone4' | 'zone5' | 'border'>;
export type ZoneChip = { label: string; token: ZoneToken };

const ZONE_PATTERN = /^Zona ([0-5])$/;

/** Chip of the closed `intensity_zone` set: `Z0`..`Z5`, `S/FC`; anything else has no chip (DIARY-07). */
export function zoneChip(intensityZone: string | null | undefined): ZoneChip | null {
  if (intensityZone === 'Sem FC') return { label: 'S/FC', token: 'border' };
  const match = ZONE_PATTERN.exec(intensityZone ?? '');
  if (!match) return null;
  return { label: `Z${match[1]}`, token: `zone${match[1]}` as ZoneToken };
}
