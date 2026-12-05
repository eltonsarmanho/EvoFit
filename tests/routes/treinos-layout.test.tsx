import { Slot, Stack } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';
import { Text } from 'react-native';

import WorkoutsLayout from '../../src/app/(tabs)/treinos/_layout';

function List() {
  return <Text>Lista de treinos</Text>;
}
function Detail() {
  return <Text>Detalhe do treino</Text>;
}

async function open(initialUrl: string) {
  return renderRouter(
    { _layout: () => <Slot />, 'treinos/_layout': WorkoutsLayout, 'treinos/index': List, 'treinos/[cycleId]/[templateId]': Detail },
    { initialUrl },
  );
}

describe('TRAIN-52: workouts tab stack', () => {
  it('renders the index screen inside the stack', async () => {
    await open('/treinos');

    expect(screen).toHavePathname('/treinos');
    expect(screen.getByText('Lista de treinos')).toBeTruthy();
  });

  it('renders the [cycleId]/[templateId] screen with both ids as params', async () => {
    await open('/treinos/3/5');

    expect(screen).toHavePathname('/treinos/3/5');
    expect(screen).toHaveSegments(['treinos', '[cycleId]', '[templateId]']);
    expect(screen.getByText('Detalhe do treino')).toBeTruthy();
  });

  it('declares a Stack without native header and with the two screens', () => {
    const stack = WorkoutsLayout();
    const names = (Array.isArray(stack.props.children) ? stack.props.children : [stack.props.children]).map(
      (child: { props: { name: string } }) => child.props.name,
    );

    expect(stack.type).toBe(Stack);
    expect(stack.props.screenOptions).toEqual({ headerShown: false });
    expect(names).toEqual(['index', '[cycleId]/[templateId]']);
  });
});
