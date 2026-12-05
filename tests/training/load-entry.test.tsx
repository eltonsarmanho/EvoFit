import fs from 'fs';
import path from 'path';

import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { LoadEntry } from '@/features/training/components/load-entry';

const INVALID = 'Informe uma carga válida (0 a 999 kg).';

describe('TRAIN-07: the + and - buttons', () => {
  it('+ calls onChange with stepLoad(value, +2.5)', async () => {
    const onChange = jest.fn();
    await render(<LoadEntry label="Carga" value="40" onChange={onChange} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Carga: aumentar 2,5 kg' }));

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('42.5');
  });

  it('- calls onChange with stepLoad(value, -2.5)', async () => {
    const onChange = jest.fn();
    await render(<LoadEntry label="Carga" value="40" onChange={onChange} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Carga: diminuir 2,5 kg' }));

    expect(onChange).toHaveBeenCalledWith('37.5');
  });

  it('- never goes below 0 and + never above 999', async () => {
    const onChange = jest.fn();
    const view = await render(<LoadEntry label="Carga" value="1" onChange={onChange} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Carga: diminuir 2,5 kg' }));
    expect(onChange).toHaveBeenLastCalledWith('0');

    await view.rerender(<LoadEntry label="Carga" value="998" onChange={onChange} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Carga: aumentar 2,5 kg' }));
    expect(onChange).toHaveBeenLastCalledWith('999');
  });

  it('an empty entry starts from 0', async () => {
    const onChange = jest.fn();
    await render(<LoadEntry label="Carga" value="" onChange={onChange} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Carga: aumentar 2,5 kg' }));

    expect(onChange).toHaveBeenCalledWith('2.5');
  });

  it('the buttons have a touch area of at least 44 points', async () => {
    await render(<LoadEntry label="Carga" value="40" onChange={jest.fn()} />);

    for (const name of ['Carga: aumentar 2,5 kg', 'Carga: diminuir 2,5 kg']) {
      const style = StyleSheet.flatten(screen.getByRole('button', { name }).props.style);
      expect(style.minWidth ?? style.width).toBeGreaterThanOrEqual(44);
      expect(style.minHeight ?? style.height).toBeGreaterThanOrEqual(44);
    }
  });
});

describe('typing', () => {
  it('forwards the typed text to onChange as is', async () => {
    const onChange = jest.fn();
    await render(<LoadEntry label="Carga" value="" onChange={onChange} />);

    await fireEvent.changeText(screen.getByLabelText('Carga'), '42,5');

    expect(onChange).toHaveBeenCalledWith('42,5');
  });
});

describe('TRAIN-08: validation message', () => {
  it.each(['abc', '1000', '12.55', '-5'])('invalid text "%s" shows the message below the field', async (value) => {
    await render(<LoadEntry label="Carga" value={value} onChange={jest.fn()} />);

    expect(screen.getByText(INVALID)).toBeTruthy();
  });

  it.each(['', '0', '40', '42,5', '999'])('valid text "%s" shows no message', async (value) => {
    await render(<LoadEntry label="Carga" value={value} onChange={jest.fn()} />);

    expect(screen.queryByText(INVALID)).toBeNull();
  });
});

describe('bodyweight', () => {
  it('an empty field shows "Peso corporal"', async () => {
    await render(<LoadEntry label="Carga" value="" onChange={jest.fn()} />);

    expect(screen.getByPlaceholderText('Peso corporal')).toBeTruthy();
  });
});

it('colors come only from the theme (no hexadecimal in the file)', () => {
  const source = fs.readFileSync(path.join(__dirname, '../../src/features/training/components/load-entry.tsx'), 'utf8');

  expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  expect(source).toContain('useTheme');
});
