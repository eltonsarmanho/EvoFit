import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, StyleSheet, Text } from 'react-native';

import { Sheet } from '@/components/ui/sheet';
import { UndoToast } from '@/components/ui/undo-toast';

jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);

const press = async (name: string) => act(async () => fireEvent.press(screen.getByRole('button', { name })));

describe('UXS-39: the sheet', () => {
  it('shows its title as a heading and what it holds, and closes by "Fechar", by the scrim and by the Android back', async () => {
    const onClose = jest.fn();
    await render(
      <Sheet title="Qual treino você vai fazer?" onClose={onClose}>
        <Text>Treino A</Text>
      </Sheet>,
    );
    expect(screen.getByRole('header', { name: 'Qual treino você vai fazer?' })).toBeTruthy();
    expect(screen.getByText('Treino A')).toBeTruthy();

    await press('Fechar');
    await act(async () => fireEvent.press(screen.getByTestId('sheet-scrim', { includeHiddenElements: true })));
    await act(async () => fireEvent(screen.getByTestId('sheet'), 'requestClose'));

    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it('stays open while a call is running', async () => {
    const onClose = jest.fn();
    await render(
      <Sheet title="Peso" onClose={onClose} busy>
        <Text>x</Text>
      </Sheet>,
    );

    await press('Fechar');
    await act(async () => fireEvent.press(screen.getByTestId('sheet-scrim', { includeHiddenElements: true })));
    await act(async () => fireEvent(screen.getByTestId('sheet'), 'requestClose'));

    expect(onClose).not.toHaveBeenCalled();
  });
});

describe('UXS-39: the sheet follows the accessibility settings', () => {
  it('has a "Fechar" target of at least 44 pt', async () => {
    await render(
      <Sheet title="Peso" onClose={jest.fn()}>
        <Text>x</Text>
      </Sheet>,
    );

    const style = StyleSheet.flatten(screen.getByRole('button', { name: 'Fechar' }).props.style);
    expect(style.width).toBeGreaterThanOrEqual(44);
    expect(style.height).toBeGreaterThanOrEqual(44);
  });

  it('fades in by default and with no animation when the system asks to reduce motion', async () => {
    const view = await render(
      <Sheet title="Peso" onClose={jest.fn()}>
        <Text>x</Text>
      </Sheet>,
    );
    expect(screen.getByTestId('sheet').props.animationType).toBe('fade');
    await view.unmount();

    jest.mocked(AccessibilityInfo.isReduceMotionEnabled).mockResolvedValue(true);
    await render(
      <Sheet title="Peso" onClose={jest.fn()}>
        <Text>x</Text>
      </Sheet>,
    );
    await act(async () => undefined);
    expect(screen.getByTestId('sheet').props.animationType).toBe('none');
    jest.mocked(AccessibilityInfo.isReduceMotionEnabled).mockResolvedValue(false);
  });
});

describe('UXS-20: the notice with "Desfazer"', () => {
  it('says what happened and undoes by the action', async () => {
    const onUndo = jest.fn();
    await render(<UndoToast message="Treino A: 23/12." onUndo={onUndo} />);
    expect(screen.getByText('Treino A: 23/12.')).toBeTruthy();

    await act(async () => fireEvent.press(screen.getByRole('button', { name: 'Desfazer' })));

    expect(onUndo).toHaveBeenCalledTimes(1);
  });

  it('UXS-39: the action has a touch target of at least 44 pt', async () => {
    await render(<UndoToast message="Treino A: 23/12." onUndo={jest.fn()} />);

    expect(StyleSheet.flatten(screen.getByRole('button', { name: 'Desfazer' }).props.style).minHeight).toBeGreaterThanOrEqual(44);
  });

  it('shows nothing without a message, and no action without one to run', async () => {
    const view = await render(<UndoToast message={null} />);
    expect(view.toJSON()).toBeNull();

    await view.rerender(<UndoToast message="Agendamento removido." />);

    expect(screen.queryByRole('button', { name: 'Desfazer' })).toBeNull();
  });
});
