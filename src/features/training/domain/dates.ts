const pad = (value: number) => String(value).padStart(2, '0');

/** `YYYY-MM-DD` of `now` in the device's time zone (never through UTC). */
export function localIsoDate(now: Date): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** The calendar day `days` after `iso` (`YYYY-MM-DD`), by calendar arithmetic so it holds across DST changes. */
export function addDaysIso(iso: string, days: number): string {
  const [year, month, day] = iso.split('-').map(Number);
  return localIsoDate(new Date(year, month - 1, day + days));
}

/** `dd/mm/aaaa` of a `YYYY-MM-DD` date. */
export function formatBrDate(iso: string): string {
  const [year, month, day] = iso.split('-');
  return `${day}/${month}/${year}`;
}

/** Short elapsed time for "Atualizado há <tempo>" (TRAIN-55). */
export function formatAge(elapsedMs: number): string {
  const minutes = Math.floor(Math.max(0, elapsedMs) / 60_000);
  if (minutes < 1) return 'menos de 1 min';
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h`;
  const days = Math.floor(hours / 24);
  return days === 1 ? '1 dia' : `${days} dias`;
}
