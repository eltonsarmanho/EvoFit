import fs from 'fs';
import path from 'path';
import { createRef } from 'react';

import { fireEvent, render, screen } from '@testing-library/react-native';
import { Pressable, Text } from 'react-native';

import { TextField, type TextFieldRef } from '@/components/ui/text-field';

describe('TextField', () => {
  it('shows the label, links it to the input by accessibilityLabel and shows the value', async () => {
    await render(<TextField label="E-mail" value="ana@example.com" onChangeText={jest.fn()} />);

    const input = screen.getByLabelText('E-mail');
    expect(screen.getByText('E-mail')).toBeTruthy();
    expect(input.props.value).toBe('ana@example.com');
  });

  it('passes the TextInput properties through', async () => {
    await render(
      <TextField
        label="Senha"
        value=""
        onChangeText={jest.fn()}
        onSubmitEditing={jest.fn()}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="current-password"
        textContentType="password"
        secureTextEntry
        editable={false}
        returnKeyType="send"
      />,
    );

    expect(screen.getByLabelText('Senha').props).toMatchObject({
      keyboardType: 'email-address',
      autoCapitalize: 'none',
      autoCorrect: false,
      autoComplete: 'current-password',
      textContentType: 'password',
      secureTextEntry: true,
      editable: false,
      returnKeyType: 'send',
    });
  });

  it('forwards onChangeText and onSubmitEditing', async () => {
    const onChangeText = jest.fn();
    const onSubmitEditing = jest.fn();
    await render(<TextField label="Senha" value="" onChangeText={onChangeText} onSubmitEditing={onSubmitEditing} />);
    const input = screen.getByLabelText('Senha');

    await fireEvent.changeText(input, 'abc');
    await fireEvent(input, 'submitEditing');

    expect(onChangeText).toHaveBeenCalledWith('abc');
    expect(onSubmitEditing).toHaveBeenCalledTimes(1);
  });

  it('hands the ref to the TextInput so the caller can focus it', async () => {
    const ref = createRef<TextFieldRef>();
    await render(<TextField ref={ref} label="Senha" value="" onChangeText={jest.fn()} />);

    expect(ref.current).not.toBeNull();
    expect(typeof ref.current?.focus).toBe('function');
  });

  it('with error shows the text below the field with the alert role; without it renders no text', async () => {
    const { rerender } = await render(<TextField label="E-mail" value="" onChangeText={jest.fn()} error="Informe um e-mail válido." />);

    expect(screen.getByRole('alert')).toHaveTextContent('Informe um e-mail válido.');

    await rerender(<TextField label="E-mail" value="" onChangeText={jest.fn()} />);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText('Informe um e-mail válido.')).toBeNull();

    await rerender(<TextField label="E-mail" value="" onChangeText={jest.fn()} error={null} />);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('accepts an element on the right that keeps its own accessibility label', async () => {
    const onPress = jest.fn();
    await render(
      <TextField
        label="Senha"
        value=""
        onChangeText={jest.fn()}
        right={
          <Pressable accessibilityRole="button" accessibilityLabel="Mostrar senha" onPress={onPress}>
            <Text>olho</Text>
          </Pressable>
        }
      />,
    );

    const toggle = screen.getByLabelText('Mostrar senha');
    await fireEvent.press(toggle);

    expect(onPress).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText('Senha')).toBeTruthy(); // the input keeps its own label
  });

  it('takes colors from the theme tokens: no literal color in the source file', () => {
    const source = fs.readFileSync(path.join(__dirname, '../../src/components/ui/text-field.tsx'), 'utf8');

    expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}/);
    expect(source).not.toMatch(/rgba?\(/);
    expect(source).toContain('useTheme');
  });
});
