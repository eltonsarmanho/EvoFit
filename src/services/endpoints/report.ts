import type { ReportKind } from '@/features/report/domain';
import { apiClient } from '@/services/api/client';
import { AppApiError } from '@/services/api/errors';

/** The server builds the PDF while the request waits. */
export const REPORT_TIMEOUT_MS = 60_000;

export type Report = { bytes: Uint8Array; name: string };

const pad = (n: number) => String(n).padStart(2, '0');
const stamp = (d: Date) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
/** The name the server gave the file, or the same pattern built here. Only that exact shape is accepted. */
export function reportName(disposition: unknown, days: number, today: Date): string {
  const given = typeof disposition === 'string' ? /filename="?(evolucao_\d{8}_\d{8}\.pdf)/.exec(disposition)?.[1] : undefined;
  if (given) return given;
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (days - 1));
  return `evolucao_${stamp(start)}_${stamp(today)}.pdf`;
}

function isPdf(bytes: Uint8Array): boolean {
  return String.fromCharCode(...bytes.subarray(0, 5)) === '%PDF-';
}

export async function getReport(days: number, kind: ReportKind, signal: AbortSignal): Promise<Report> {
  const response = await apiClient.get<ArrayBuffer>('/student/report', {
    params: { days, report_type: kind },
    headers: { Accept: 'application/pdf' },
    responseType: 'arraybuffer',
    timeout: REPORT_TIMEOUT_MS,
    signal,
  });
  const bytes = new Uint8Array(response.data);
  if (!isPdf(bytes)) throw new AppApiError('invalid_response');
  return { bytes, name: reportName(response.headers['content-disposition'], days, new Date()) };
}
