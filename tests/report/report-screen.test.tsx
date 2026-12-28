import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { startActivityAsync } from 'expo-intent-launcher';
import { shareAsync } from 'expo-sharing';
import { Platform, StyleSheet } from 'react-native';

import { ReportScreen } from '@/features/report/report-screen';
import { getReport } from '@/services/endpoints/report';

const mockFiles = new Set<string>();
jest.mock('expo-file-system', () => {
  class Directory {
    uri: string;
    constructor(base: { uri: string }, name: string) {
      this.uri = `${base.uri}${name}/`;
    }
    get exists() {
      return [...mockFiles].some((f) => f.startsWith(this.uri));
    }
    create() {}
    delete() {
      for (const f of [...mockFiles]) if (f.startsWith(this.uri)) mockFiles.delete(f);
    }
  }
  class File {
    static written = async () => {};
    uri: string;
    contentUri: string;
    name: string;
    constructor(dir: { uri: string }, name: string) {
      this.name = name;
      this.uri = `${dir.uri}${name}`;
      this.contentUri = `content://app/${name}`;
    }
    create() {
      mockFiles.add(this.uri);
    }
    async write() {
      await File.written();
    }
  }
  return { File, Directory, Paths: { cache: { uri: 'file:///cache/' } } };
});
jest.mock('@/components/navigation/stack-header', () => ({ StackHeader: () => null }));
let mockGeneration = 1;
jest.mock('@/features/auth/session', () => ({ sessionManager: { getCurrent: () => ({ generation: mockGeneration }) } }));
let mockOnline = true;
jest.mock('@/features/training/connectivity', () => ({ useIsOnline: () => mockOnline }));
jest.mock('@/services/endpoints/report', () => ({ getReport: jest.fn() }));

const read = jest.mocked(getReport);
const NAME = 'evolucao_20261127_20261226.pdf';
const report = { bytes: new Uint8Array([37, 80, 68, 70, 45]), name: NAME };
const platform = Platform.OS;
const flush = () => act(async () => {});
const press = async (name: string) => {
  await fireEvent.press(screen.getByRole('button', { name }));
  await flush();
};
const show = () => render(<ReportScreen />);
const generate = () => press('Gerar relatório');

beforeEach(() => {
  mockFiles.clear();
  mockOnline = true;
  mockGeneration = 1;
  Platform.OS = 'ios';
  read.mockReset().mockResolvedValue(report);
  jest.mocked(shareAsync).mockReset().mockResolvedValue(undefined);
  jest.mocked(startActivityAsync).mockReset().mockResolvedValue({ resultCode: 0 } as never);
});
afterEach(() => {
  Platform.OS = platform;
});

const { File: MockFile } = jest.requireMock('expo-file-system') as { File: { written: () => Promise<void> } };

it('REL-02: offers the four periods with 30 selected and the two sizes with Resumido checked', async () => {
  await show();

  expect(screen.getAllByRole('tab').map((t) => t.props.accessibilityLabel)).toEqual(['30 dias', '45 dias', '60 dias', '90 dias']);
  expect(screen.getByRole('tab', { name: '30 dias' }).props.accessibilityState.selected).toBe(true);
  expect(screen.getByRole('radio', { name: /Resumido/ }).props.accessibilityState.checked).toBe(true);
  expect(screen.getByRole('radio', { name: /Completo/ }).props.accessibilityState.checked).toBe(false);
});

it('REL-03: asks once, with the chosen period and size', async () => {
  await show();
  await fireEvent.press(screen.getByRole('tab', { name: '45 dias' }));
  await fireEvent.press(screen.getByRole('radio', { name: /Completo/ }));
  await generate();

  expect(read).toHaveBeenCalledTimes(1);
  expect(read.mock.calls[0].slice(0, 2)).toEqual([45, 'completo']);
});

it('REL-04, REL-05: shows the wait, and cancelling aborts and ignores the answer', async () => {
  let answer: (value: typeof report) => void = () => undefined;
  read.mockReturnValue(new Promise((resolve) => (answer = resolve)));
  await show();
  await generate();
  expect(screen.getByText('Preparando seu relatório…')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Gerar relatório' })).toBeNull();

  await press('Cancelar');
  await act(async () => answer(report));

  expect(read.mock.calls[0][2].aborted).toBe(true);
  expect(screen.queryByText('Relatório pronto')).toBeNull();
  expect(mockFiles.size).toBe(0);
});

it('REL-05, REL-14: leaving aborts the request', async () => {
  read.mockReturnValue(new Promise(() => undefined));
  const view = await show();
  await generate();
  await view.unmount();

  expect(read.mock.calls[0][2].aborted).toBe(true);
});

it('REL-06, REL-07: on iOS shows the period, size and name, and shares the file', async () => {
  await show();
  await generate();

  expect(screen.getByRole('alert')).toHaveTextContent('Relatório pronto');
  for (const text of ['Relatório pronto', '27/11/2026 a 26/12/2026', 'Resumido', NAME]) expect(screen.getByText(text)).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Abrir' })).toBeNull();
  await press('Abrir ou salvar');
  expect(shareAsync).toHaveBeenCalledWith(`file:///cache/report/${NAME}`, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' });
});

it('REL-08, REL-09: on Android opens with read access to that file, or shares it', async () => {
  Platform.OS = 'android';
  await show();
  await generate();

  await press('Abrir');
  expect(startActivityAsync).toHaveBeenCalledWith('android.intent.action.VIEW', {
    data: `content://app/${NAME}`,
    type: 'application/pdf',
    flags: 1,
  });
  await press('Salvar ou enviar');
  expect(shareAsync).toHaveBeenCalledTimes(1);
});

it.each([
  ['android', 'Abrir', 'Não foi possível abrir o PDF. Tente salvar ou enviar o arquivo.'],
  ['ios', 'Abrir ou salvar', 'Não foi possível abrir o PDF.'],
] as const)('REL-10: says when %s cannot open the file', async (os, button, message) => {
  Platform.OS = os;
  jest.mocked(startActivityAsync).mockRejectedValue(new Error('no viewer'));
  jest.mocked(shareAsync).mockRejectedValue(new Error('refused'));
  await show();
  await generate();
  await press(button);

  expect(screen.getByText(message)).toBeTruthy();
});

it('REL-11, REL-14: going back keeps the choice and deletes the file', async () => {
  await show();
  await fireEvent.press(screen.getByRole('tab', { name: '90 dias' }));
  await fireEvent.press(screen.getByRole('radio', { name: /Completo/ }));
  await generate();
  expect(mockFiles.size).toBe(1);

  await press('Mudar período ou tamanho');
  expect(screen.getByRole('radio', { name: /Completo/ }).props.accessibilityState.checked).toBe(true);

  expect(screen.getByRole('tab', { name: '90 dias' }).props.accessibilityState.selected).toBe(true);
  expect(mockFiles.size).toBe(0);
});

it('REL-14: leaving the screen deletes the file, and one left behind goes on opening', async () => {
  mockFiles.add('file:///cache/report/old.pdf');
  const view = await show();
  expect(mockFiles.size).toBe(0);
  await generate();
  await view.unmount();

  expect(mockFiles.size).toBe(0);
});

it('REL-12: offline keeps the button off and says why', async () => {
  mockOnline = false;
  await show();

  expect(screen.getByRole('button', { name: 'Gerar relatório' })).toBeDisabled();
  expect(screen.getByText('Sem conexão. Para gerar o relatório, conecte-se à internet.')).toBeTruthy();
});

it('REL-13: a failure offers another try', async () => {
  read.mockRejectedValueOnce(new Error('timeout'));
  await show();
  await generate();
  expect(screen.getByText('Não foi possível gerar o relatório.')).toBeTruthy();

  await press('Tentar de novo');

  expect(screen.getByText('Relatório pronto')).toBeTruthy();
});

it('REL-16: a large font stacks the periods', async () => {
  const scale = globalThis as { testFontScale?: number };
  const side = () => StyleSheet.flatten(screen.getByRole('tab', { name: '30 dias' }).props.style).flex;
  const normal = await show();
  expect(side()).toBe(1);
  await normal.unmount();

  scale.testFontScale = 2;
  await show();
  expect(side()).toBeUndefined();
  scale.testFontScale = undefined;
});

it('REL-17: drops the answer when another student signed in', async () => {
  read.mockImplementation(async () => {
    mockGeneration = 2;
    return report;
  });
  await show();
  await generate();

  expect(screen.queryByText('Relatório pronto')).toBeNull();
  expect(mockFiles.size).toBe(0);
});

it('REL-05: a file written after a cancel is taken away', async () => {
  let done: () => void = () => undefined;
  MockFile.written = () => new Promise<void>((resolve) => (done = resolve));
  await show();
  await generate();
  await press('Cancelar');
  await act(async () => done());
  MockFile.written = async () => {};

  expect(screen.queryByText('Relatório pronto')).toBeNull();
  expect(mockFiles.size).toBe(0);
});

it('REL-10: a second tap while the first is opening shows no error', async () => {
  Platform.OS = 'android';
  jest.mocked(startActivityAsync).mockReturnValueOnce(new Promise(() => undefined)).mockRejectedValue(new Error('busy'));
  await show();
  await generate();
  await press('Abrir');
  await press('Abrir');

  expect(startActivityAsync).toHaveBeenCalledTimes(1);
  expect(screen.queryByText(/Não foi possível abrir/)).toBeNull();
});

it('REL-12, REL-13: offline after a failure says why the retry is off', async () => {
  read.mockImplementation(async () => {
    mockOnline = false;
    throw new Error('network');
  });
  await show();
  await generate();

  expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeDisabled();
  expect(screen.getByText('Sem conexão. Para gerar o relatório, conecte-se à internet.')).toBeTruthy();
});
