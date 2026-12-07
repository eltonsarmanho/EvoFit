import fs from 'fs';
import path from 'path';

import { fireEvent, render, screen } from '@testing-library/react-native';

import { StyleSheet } from 'react-native';

import { Button } from '@/components/ui/button';
import { palette } from '@/theme/tokens';

describe('Button', () => {
  it('is never shorter than the 44 pt touch target (HIG, Material 3)', async () => {
    await render(<Button label="Entrar" onPress={jest.fn()} />);

    expect(StyleSheet.flatten(screen.getByRole('button', { name: 'Entrar' }).props.style).minHeight).toBe(44);
  });

  it('renders the label, has the button role and fires onPress on tap', async () => {
    const onPress = jest.fn();
    await render(<Button label="Entrar" onPress={onPress} />);

    const button = screen.getByRole('button', { name: 'Entrar' });
    expect(screen.getByText('Entrar')).toBeTruthy();

    await fireEvent.press(button);

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('loading shows the indicator, blocks the tap and exposes busy and disabled', async () => {
    const onPress = jest.fn();
    await render(<Button label="Entrar" onPress={onPress} loading />);

    const button = screen.getByRole('button', { name: 'Entrar' });
    expect(screen.getByTestId('button-loading')).toBeTruthy();
    expect(button.props.accessibilityState).toMatchObject({ busy: true, disabled: true });

    await fireEvent.press(button);

    expect(onPress).not.toHaveBeenCalled();
  });

  it('disabled blocks the tap and exposes disabled without an indicator and without busy', async () => {
    const onPress = jest.fn();
    await render(<Button label="Entrar" onPress={onPress} disabled />);

    const button = screen.getByRole('button', { name: 'Entrar' });
    expect(screen.queryByTestId('button-loading')).toBeNull();
    expect(button.props.accessibilityState).toMatchObject({ disabled: true });
    expect(button.props.accessibilityState.busy).toBeFalsy();

    await fireEvent.press(button);

    expect(onPress).not.toHaveBeenCalled();
  });

  it('an enabled idle button is neither busy nor disabled and shows no indicator', async () => {
    await render(<Button label="Entrar" onPress={jest.fn()} />);

    const button = screen.getByRole('button', { name: 'Entrar' });
    expect(button.props.accessibilityState.busy).toBeFalsy();
    expect(button.props.accessibilityState.disabled).toBeFalsy();
    expect(screen.queryByTestId('button-loading')).toBeNull();
  });

  it('destructive is transparent with danger border and text; primary stays filled', async () => {
    const colors = palette.light;
    await render(
      <>
        <Button label="Remover" onPress={jest.fn()} variant="destructive" />
        <Button label="Abrir" onPress={jest.fn()} />
      </>,
    );
    const flat = (name: string) => StyleSheet.flatten(screen.getByRole('button', { name }).props.style);
    const destructive = flat('Remover');
    expect(destructive.backgroundColor).toBe('transparent');
    expect(destructive.borderColor).toBe(colors.danger);
    expect(destructive.borderWidth).toBeGreaterThan(0);
    expect(StyleSheet.flatten(screen.getByText('Remover').props.style).color).toBe(colors.danger);
    expect(flat('Abrir').backgroundColor).toBe(colors.primary);
  });

  it('only destructive has a border, and both variants keep the same outer size', async () => {
    await render(
      <>
        <Button label="Remover" onPress={jest.fn()} variant="destructive" />
        <Button label="Abrir" onPress={jest.fn()} />
      </>,
    );
    const flat = (name: string) => StyleSheet.flatten(screen.getByRole('button', { name }).props.style);
    const outer = (style: ReturnType<typeof flat>) => ({
      height: style.paddingVertical + (style.borderWidth ?? 0),
      width: style.paddingHorizontal + (style.borderWidth ?? 0),
    });
    expect(flat('Abrir').borderWidth ?? 0).toBe(0);
    expect(flat('Remover').borderWidth).toBe(1);
    expect(outer(flat('Remover'))).toEqual(outer(flat('Abrir')));
  });

  it('destructive keeps role, loading, busy and the blocked tap', async () => {
    const onPress = jest.fn();
    await render(<Button label="Remover" onPress={onPress} variant="destructive" loading />);
    const button = screen.getByRole('button', { name: 'Remover' });
    expect(screen.getByTestId('button-loading')).toBeTruthy();
    expect(button.props.accessibilityState).toMatchObject({ busy: true, disabled: true });
    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
  });

  it('takes colors and radius from the theme tokens: no literal color in the source file', () => {
    const source = fs.readFileSync(path.join(__dirname, '../../src/components/ui/button.tsx'), 'utf8');

    expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}/);
    expect(source).not.toMatch(/rgba?\(/);
    expect(source).toContain('useTheme');
  });
});
