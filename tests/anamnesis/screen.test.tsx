import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Alert, type AlertButton } from 'react-native';

import { AnamnesisScreen } from '@/features/anamnesis/components/anamnesis-screen';
import { QuestionnaireSection } from '@/features/anamnesis/components/questionnaire-section';
import { CONSENT_TEXT } from '@/features/anamnesis/domain';
import { useIsOnline } from '@/features/training/connectivity';
import { AppApiError } from '@/services/api/errors';
import { getAnamnesis, sendAnamnesis, type Anamnesis } from '@/services/endpoints/student';
import { queryClient, resetQueryCache } from '@/services/query/query-client';

import { QUESTIONS } from './fixtures';

const mockPush = jest.fn();
const mockDispatch = jest.fn();
let mockPrevent: { on: boolean; run: (event: unknown) => void } = { on: false, run: () => undefined };
jest.mock('expo-router', () => ({
  router: { push: (href: string) => mockPush(href), canDismiss: () => true, back: jest.fn(), replace: jest.fn() },
  useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect]),
  useNavigation: () => ({ dispatch: mockDispatch }),
  usePreventRemove: (on: boolean, run: (event: unknown) => void) => {
    mockPrevent = { on, run };
  },
}));
jest.mock('@/components/navigation/stack-header', () => ({ StackHeader: () => null }));
jest.mock('@/features/training/queries', () => ({ shouldRetry: () => false }));
jest.mock('@/features/training/connectivity', () => ({ useIsOnline: jest.fn() }));
jest.mock('@/services/endpoints/student', () => ({ getAnamnesis: jest.fn(), sendAnamnesis: jest.fn(), getNotices: jest.fn() }));

const read = jest.mocked(getAnamnesis);
const send = jest.mocked(sendAnamnesis);
const online = jest.mocked(useIsOnline);
const data = (extra: Partial<Anamnesis> = {}): Anamnesis => ({
  pending: { id: 8, expires_at: '2027-01-02T12:00:00Z' },
  trainer_name: 'Ana',
  answered_at: null,
  questions: QUESTIONS,
  responses: {},
  ...extra,
});

const flush = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 10));
  });
const show = async (ui: React.ReactElement = <AnamnesisScreen />) => {
  await render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
  await flush();
};
const press = async (name: string, role: 'button' | 'radio' | 'checkbox' = 'button') => {
  await fireEvent.press(screen.getByRole(role, { name }));
};
const next = () => press('Próximo');

/** Answers the four steps up to the last one. */
async function fill({ pain = 'Não' } = {}) {
  await press('Dias por semana: 3', 'radio');
  await next();
  await press('Não', 'radio');
  await next();
  await press(pain, 'radio');
  if (pain === 'Sim') await press('Dor depois de trauma', 'checkbox');
  await next();
  await press('Não', 'radio');
}

beforeEach(() => {
  read.mockReset().mockResolvedValue(data());
  send.mockReset().mockResolvedValue({ seek_care: false });
  online.mockReturnValue(true);
  mockPush.mockClear();
  mockDispatch.mockClear();
});
afterEach(() => resetQueryCache());

describe('the Perfil section', () => {
  it('HFN-01, HFN-02: shows the row, with "Pedido do professor" while there is a request', async () => {
    await show(<QuestionnaireSection />);

    expect(screen.getByRole('header', { name: 'Questionário' })).toBeTruthy();
    await press('Formulário Saúde, Pedido do professor');
    expect(mockPush).toHaveBeenCalledWith('/questionario');
  });

  it('HFN-02: shows the row alone without a request', async () => {
    read.mockResolvedValue(data({ pending: null }));
    await show(<QuestionnaireSection />);

    expect(screen.getByRole('button', { name: 'Formulário Saúde' })).toBeTruthy();
  });

  it('HFN-23: is hidden on a server without the questionnaire', async () => {
    read.mockRejectedValue(new AppApiError('http', { status: 404 }));
    await show(<QuestionnaireSection />);

    expect(screen.queryByText('Questionário')).toBeNull();
  });
});

describe('without a request', () => {
  it('HFN-04: says so and shows the last answers in words, without the PAR-Q', async () => {
    read.mockResolvedValue(data({ pending: null, responses: { has_pain: 'nao', parq_1: 'sim' } }));
    await show();

    expect(screen.getByText('Sem pedido do professor')).toBeTruthy();
    expect(screen.getByText('Sente dor?')).toBeTruthy();
    expect(screen.getByText('Não')).toBeTruthy();
    expect(screen.queryByText('Problema de coração?')).toBeNull();
    expect(screen.queryByRole('radio')).toBeNull();
  });
});

describe('the form', () => {
  it('HFN-03, HFN-05: opens on step 1 of 4 with the validity and the last answers filled', async () => {
    read.mockResolvedValue(data({ responses: { availability_per_week: 4 } }));
    await show();

    expect(screen.getByText('Passo 1 de 4: Rotina de treino · vale até 02/01/2027')).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Dias por semana: 4' }).props.accessibilityState.checked).toBe(true);
  });

  it('HFN-06: does not move on without a required answer and points it', async () => {
    await show();

    await next();

    expect(screen.getByText('Responda esta pergunta.')).toBeTruthy();
    expect(screen.getByText(/Passo 1 de 4/)).toBeTruthy();
  });

  it('HFN-07: a red flag asks to see a health professional', async () => {
    await show();
    await press('Dias por semana: 3', 'radio');
    await next();
    await press('Não', 'radio');
    await next();
    await press('Sim', 'radio');
    expect(screen.queryByText(/Procure um profissional/)).toBeNull();

    await press('Dor depois de trauma', 'checkbox');

    expect(screen.getByText(/Procure um profissional de saúde/)).toBeTruthy();
  });

  it('HFN-08, HFN-09: sends only with the consent, then says it was sent', async () => {
    await show();
    await fill();
    expect(screen.getByRole('button', { name: 'Enviar ao professor' }).props.accessibilityState.disabled).toBe(true);

    await press(CONSENT_TEXT, 'checkbox');
    await press('Enviar ao professor');
    await flush();

    expect(send).toHaveBeenCalledWith(
      8,
      { availability_per_week: 3, has_health_condition: 'nao', has_pain: 'nao', parq_1: 'nao' },
      true,
    );
    expect(screen.getByText('Enviado ao seu professor')).toBeTruthy();
    expect(mockPrevent.on).toBe(false);
  });

  it('HFN-10: a request no longer valid is told, with no send button left', async () => {
    send.mockRejectedValue(new AppApiError('http', { status: 410 }));
    await show();
    await fill();
    await press(CONSENT_TEXT, 'checkbox');

    await press('Enviar ao professor');
    await flush();

    expect(screen.getByText(/não está mais disponível/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Enviar ao professor' })).toBeNull();
  });

  it('HFN-11: a failure keeps the answers and offers to try again', async () => {
    send.mockRejectedValueOnce(new AppApiError('network'));
    await show();
    await fill();
    await press(CONSENT_TEXT, 'checkbox');
    await press('Enviar ao professor');
    await flush();

    expect(screen.getByText(/Suas respostas continuam aqui/)).toBeTruthy();
    await press('Tentar de novo');
    await flush();

    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls[1]).toEqual(send.mock.calls[0]);
    expect(screen.getByText('Enviado ao seu professor')).toBeTruthy();
  });

  it('HFN-12: without connection the send is off and says why', async () => {
    online.mockReturnValue(false);
    await show();
    await fill();
    await press(CONSENT_TEXT, 'checkbox');

    expect(screen.getByRole('button', { name: 'Enviar ao professor' }).props.accessibilityState.disabled).toBe(true);
    expect(screen.getByText('Precisa de internet para enviar.')).toBeTruthy();
  });

  it('HFN-13: leaving with answers asks first, saying they will be lost', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await show();
    expect(mockPrevent.on).toBe(false);

    await press('Dias por semana: 3', 'radio');
    expect(mockPrevent.on).toBe(true);
    await act(async () => mockPrevent.run({ data: { action: { type: 'GO_BACK' } } }));

    const [title, message, buttons] = alert.mock.calls[0];
    expect([title, message]).toEqual(['Sair sem enviar?', 'As respostas que você marcou serão perdidas.']);
    expect(mockDispatch).not.toHaveBeenCalled();
    (buttons as AlertButton[])[1].onPress?.();
    expect(mockDispatch).toHaveBeenCalledWith({ type: 'GO_BACK' });
    alert.mockRestore();
  });
});

describe('after sending, and the life of the answers in memory', () => {
  it('HFN-07, HFN-09: repeats the health warning and reads the notices again', async () => {
    send.mockResolvedValue({ seek_care: true });
    const invalidate = jest.spyOn(queryClient, 'invalidateQueries');
    await show();
    await fill();
    await press(CONSENT_TEXT, 'checkbox');

    await press('Enviar ao professor');
    await flush();

    expect(screen.getByText(/Procure um profissional de saúde/)).toBeTruthy();
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['notices'] });
    invalidate.mockRestore();
  });

  it('drops the answers from memory once no screen uses them', async () => {
    const view = await render(
      <QueryClientProvider client={queryClient}>
        <AnamnesisScreen />
      </QueryClientProvider>,
    );
    await flush();

    await view.unmount();
    await flush();

    expect(queryClient.getQueryCache().find({ queryKey: ['anamnesis'] })).toBeUndefined();
  });
});

it('HFN-03: an old request kept in memory never opens the form, only the one read by the screen', async () => {
  queryClient.setQueryData(['anamnesis'], data({ pending: { id: 7, expires_at: '2027-01-01T12:00:00Z' } }));
  await show();
  await fill();
  await press(CONSENT_TEXT, 'checkbox');

  await press('Enviar ao professor');
  await flush();

  expect(send.mock.calls[0][0]).toBe(8);
});
