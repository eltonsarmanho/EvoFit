import { fireEvent, render, screen } from '@testing-library/react-native';

import { LabContent } from '@/features/evolution/lab/lab-screen';
import { example, EXAMPLE_TODAY, SCENARIOS } from '@/features/evolution/lab/lab-data';

jest.mock('expo-router', () => ({ router: { replace: jest.fn() }, Stack: { Screen: () => null } }));
jest.mock('@/features/training/outbox', () => ({ getLocalDb: () => null }));
jest.mock('@/features/auth/session', () => ({ sessionManager: { getCurrent: () => null } }));

const cases = SCENARIOS.flatMap(({ id }) =>
  (['rhythm', 'zones', 'weeks'] as const).flatMap((chart) => (['a', 'b', 'c'] as const).map((variant) => [id, chart, variant] as const)),
);

describe('design lab (EVI-02, EVI-03, EVI-12, EVI-15)', () => {
  it.each(cases)('draws %s %s %s in the three periods', async (scenario, chart, variant) => {
    for (const days of [7, 30, 90]) {
      const { unmount } = await render(
        <LabContent chart={chart} variant={variant} days={days} reads={example(scenario, days)} year={example(scenario, 90)} today={EXAMPLE_TODAY} />,
      );
      expect(screen.toJSON()).not.toBeNull();
      expect(JSON.stringify(screen.toJSON())).not.toMatch(/NaN|undefined|Infinity/);
      await unmount();
    }
  });

  it('shows no status as today\'s after a week without records (EVI-07)', async () => {
    await render(
      <LabContent chart="rhythm" variant="b" days={30} reads={example('stopped', 30)} year={example('stopped', 90)} today={EXAMPLE_TODAY} />,
    );
    expect(screen.queryByText(/Você está aqui/)).toBeNull();
    expect(screen.getByText(/O ritmo volta a ser mostrado/)).toBeTruthy();
  });

  it('opens the explanation of a zone in place', async () => {
    await render(
      <LabContent chart="zones" variant="b" days={30} reads={example('regular', 30)} year={example('regular', 90)} today={EXAMPLE_TODAY} />,
    );
    await fireEvent.press(screen.getByRole('button', { name: /^Moderada: / }));
    expect(screen.getByText('Frequência cardíaca média da sessão: de 70% a 80% da sua máxima.')).toBeTruthy();
  });

  it('draws the chosen rhythm chart with dated vertical lines, a dashed usual line and no touch (EVI-18)', async () => {
    await render(
      <LabContent chart="rhythm" variant="c" days={30} reads={example('regular', 30)} year={example('regular', 90)} today={EXAMPLE_TODAY} />,
    );
    const options = { includeHiddenElements: true };
    const labels = screen.getAllByTestId('date-label', options);
    expect(labels.length).toBeGreaterThan(2);
    expect(screen.getAllByTestId('date-line', options)).toHaveLength(labels.length);
    expect(screen.getByTestId('usual-line', options).props.strokeDasharray).toBeTruthy();
    expect(screen.getByTestId('recent-line', options).props.strokeDasharray).toBeFalsy();
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    expect(screen.queryByText(/Mudanças no período/)).toBeNull();
    // EVI-19: both axes, the two shaded areas and what each one means.
    for (const id of ['axis-x', 'axis-y', 'area-above', 'area-below']) expect(screen.getByTestId(id, options)).toBeTruthy();
    expect(screen.getByText('Sombra abaixo da linha cheia: dias acima do seu habitual.')).toBeTruthy();
    expect(screen.getByText('Sombra acima da linha cheia: dias abaixo do seu habitual.')).toBeTruthy();
  });

  it.each([
    ['more', 'acima'],
    ['less', 'abaixo'],
  ] as const)('says in words which side of the usual the %s scenario ended on (EVI-12, EVI-19)', async (scenario, side) => {
    await render(
      <LabContent chart="rhythm" variant="c" days={30} reads={example(scenario, 30)} year={example(scenario, 90)} today={EXAMPLE_TODAY} />,
    );
    expect(screen.getByLabelText(new RegExp(`De \\d{2}/\\d{2}\\S* a .*, os últimos 7 dias ficaram ${side} da média de 4 semanas\\.`))).toBeTruthy();
  });
});
