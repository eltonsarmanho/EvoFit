/** A calendar month; `month` is 1 to 12. */
export type MonthRef = { year: number; month: number };

export const MONTHS_BACK = 24;
export const MONTHS_AHEAD = 12;

const MONTH_NAMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
] as const;

/** "Dezembro" for 12. */
export function monthName(month: number): string {
  return MONTH_NAMES[month - 1];
}

/** Weeks Sunday to Saturday; `null` pads before day 1 and after the last day (DIARY-01). */
export function buildMonthGrid(year: number, month: number): (number | null)[][] {
  const daysInMonth = new Date(year, month, 0).getDate();
  const offset = new Date(year, month - 1, 1).getDay();
  const cells: (number | null)[] = [
    ...Array<null>(offset).fill(null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (number | null)[][] = [];
  for (let start = 0; start < cells.length; start += 7) weeks.push(cells.slice(start, start + 7));
  return weeks;
}

/** "Dezembro de 2026" (DIARY-02). */
export function monthLabel(year: number, month: number): string {
  return `${MONTH_NAMES[month - 1]} de ${year}`;
}

/** The month `delta` months from `view`, turning the year at the ends. */
export function shiftMonth(view: MonthRef, delta: number): MonthRef {
  const index = view.year * 12 + (view.month - 1) + delta;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

const monthIndex = (ref: MonthRef) => ref.year * 12 + (ref.month - 1);

/** Oldest and newest month the screen may show: 24 before and 12 after the current one (DIARY-03). */
export function monthWindow(today: MonthRef): { min: MonthRef; max: MonthRef } {
  return { min: shiftMonth(today, -MONTHS_BACK), max: shiftMonth(today, MONTHS_AHEAD) };
}

/** Whether moving `delta` months from `view` stays inside the window around `today`. */
export function canGo(view: MonthRef, delta: number, today: MonthRef): boolean {
  const { min, max } = monthWindow(today);
  const target = monthIndex(view) + delta;
  return target >= monthIndex(min) && target <= monthIndex(max);
}

const WEEKDAY_NAMES = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'] as const;

/** "sexta-feira, 4 de dezembro de 2026" from a `YYYY-MM-DD` date (DIARY-09, DIARY-15). */
export function longDate(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number);
  const weekday = WEEKDAY_NAMES[new Date(year, month - 1, day).getDay()];
  return `${weekday}, ${day} de ${MONTH_NAMES[month - 1].toLowerCase()} de ${year}`;
}
