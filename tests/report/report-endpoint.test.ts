import { apiClient } from '@/services/api/client';
import { getReport } from '@/services/endpoints/report';

const get = jest.spyOn(apiClient, 'get');
const bytes = (text: string) => Uint8Array.from(text, (c) => c.charCodeAt(0)).buffer;
const answer = (text: string, disposition?: string) =>
  get.mockResolvedValue({ data: bytes(text), headers: { 'content-disposition': disposition } } as never);
const signal = new AbortController().signal;

it('REL-03, REL-13: asks the route with the choice, 60 seconds and the abort signal', async () => {
  answer('%PDF-1.7', 'inline; filename=evolucao_20261127_20261226.pdf');

  const report = await getReport(45, 'completo', signal);

  expect(get).toHaveBeenCalledWith('/student/report', {
    params: { days: 45, report_type: 'completo' },
    headers: { Accept: 'application/pdf' },
    responseType: 'arraybuffer',
    timeout: 60_000,
    signal,
  });
  expect(report.name).toBe('evolucao_20261127_20261226.pdf');
});

it('REL-06: builds the name from the period when the server gives none or a strange one', async () => {
  jest.useFakeTimers().setSystemTime(new Date(2026, 11, 26, 12));
  for (const disposition of [undefined, 'inline; filename=../../x.pdf']) {
    answer('%PDF-1.7', disposition);
    expect((await getReport(30, 'compacto', signal)).name).toBe('evolucao_20261127_20261226.pdf');
  }
  jest.useRealTimers();
});

it('REL-13: refuses what is not a PDF', async () => {
  answer('<html>erro</html>');

  await expect(getReport(30, 'compacto', signal)).rejects.toMatchObject({ kind: 'invalid_response' });
});
