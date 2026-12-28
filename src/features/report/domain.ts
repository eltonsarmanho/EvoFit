export type ReportKind = 'compacto' | 'completo';

export const PERIODS = [30, 45, 60, 90] as const;
export type ReportDays = (typeof PERIODS)[number];

export const KINDS: readonly { id: ReportKind; label: string; detail: string }[] = [
  { id: 'compacto', label: 'Resumido', detail: '1 página, o principal' },
  { id: 'completo', label: 'Completo', detail: 'Várias páginas, com detalhes e gráficos' },
];

const br = (s: string) => `${s.slice(6)}/${s.slice(4, 6)}/${s.slice(0, 4)}`;

/** "27/11/2026 a 26/12/2026", read from the file name. */
export function periodLabel(name: string): string {
  const [, start, end] = name.replace('.pdf', '').split('_');
  return `${br(start)} a ${br(end)}`;
}
