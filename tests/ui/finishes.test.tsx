import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import config from '../../app.json';
import { LineChart } from '@/components/charts/line-chart';
import { refreshAction } from '@/components/ui/refresh-action';
import { HowToRead } from '@/components/ui/how-to-read';
import { CALENDAR_HELP } from '@/features/diary/domain/zones';

const points = [{ x: '2026-12-01', y: 1 }, { x: '2026-12-02', y: 2 }];
const HIDDEN = { includeHiddenElements: true };

describe('HARD-07 and HARD-08: finishes', () => {
  it('draws the dashed series dashed in the legend too', async () => {
    await render(
      <LineChart
        series={[{ name: 'Curta', color: 'primary', points }, { name: 'Longa', color: 'text', points }]}
        accessibilityLabel="Cargas"
        formatValue={String}
        formatDate={String}
      />,
    );

    expect(screen.getByTestId('legend-Curta', HIDDEN).props.strokeDasharray).toBeFalsy();
    expect(screen.getByTestId('legend-Longa', HIDDEN).props.strokeDasharray).toBeTruthy();
  });

  it('offers "Atualizar" to the screen reader on the screen title', async () => {
    const refresh = jest.fn();
    await render(<Text {...refreshAction(refresh)}>Perfil</Text>);
    const title = screen.getByText('Perfil');

    expect(title.props.accessibilityActions).toEqual([{ name: 'refresh', label: 'Atualizar' }]);
    await fireEvent(title, 'accessibilityAction', { nativeEvent: { actionName: 'refresh' } });
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('explains the marks and acronyms of the calendar one tap away', async () => {
    await render(<HowToRead subject="calendário" text={CALENDAR_HELP} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Como ler: calendário' }));

    const help = screen.getByText(CALENDAR_HELP);
    expect(help.props.children).toContain('S/FC: atividade sem frequência cardíaca (FC) registrada.');
  });

  it('declares Brazilian Portuguese as the language of the iOS app', () => {
    expect(config.expo.ios.infoPlist.CFBundleDevelopmentRegion).toBe('pt-BR');
  });
});
