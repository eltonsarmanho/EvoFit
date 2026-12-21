import { Slot, Stack } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';
import { Text } from 'react-native';

import TrainingsLayout from '../../src/app/(tabs)/(treinos)/_layout';

function List() {
  return <Text>Lista de treinos</Text>;
}
function Detail() {
  return <Text>Detalhe do treino</Text>;
}
function Calendar() {
  return <Text>Calendário do mês</Text>;
}

async function open(initialUrl: string) {
  return renderRouter(
    {
      _layout: () => <Slot />,
      '(treinos)/_layout': TrainingsLayout,
      '(treinos)/diario/index': Calendar,
      '(treinos)/diario/[date]': Detail,
      '(treinos)/treinos/index': List,
      '(treinos)/treinos/[cycleId]/[templateId]': Detail,
    },
    { initialUrl },
  );
}

describe('UXS-25, TRAIN-52: the stack of the Treinos tab', () => {
  it.each([
    ['/diario', 'Calendário do mês'],
    ['/treinos', 'Lista de treinos'],
  ])('%s keeps opening its view', async (url, text) => {
    await open(url);

    expect(screen).toHavePathname(url);
    expect(screen.getByText(text)).toBeTruthy();
  });

  it('renders the [cycleId]/[templateId] screen with both ids as params', async () => {
    await open('/treinos/3/5');

    expect(screen).toHavePathname('/treinos/3/5');
    expect(screen).toHaveSegments(['(treinos)', 'treinos', '[cycleId]', '[templateId]']);
    expect(screen.getByText('Detalhe do treino')).toBeTruthy();
  });

  it('declares one Stack without native header, starting on the calendar', () => {
    const stack = TrainingsLayout();
    const names = stack.props.children.map((child: { props: { name: string } }) => child.props.name);

    expect(stack.type).toBe(Stack);
    expect(stack.props.screenOptions).toEqual({ headerShown: false });
    expect(names).toEqual(['diario/index', 'treinos/index', 'diario/[date]', 'treinos/[cycleId]/[templateId]']);
  });
});
