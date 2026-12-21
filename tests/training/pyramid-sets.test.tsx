import fs from 'fs';
import path from 'path';

import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { SetTable } from '@/features/training/components/set-table';
import { palette } from '@/theme/tokens';

const pyramid = { planned_sets: 4, planned_reps: '12-10-10-8' };
const props = {
  exercise: pyramid,
  loads: ['20', '30', '34', '40'],
  checked: [false, false, false, false],
  previous: ['15', '', '30', '35'],
  onLoadChange: jest.fn(),
  onLoadAllChange: jest.fn(),
  onToggle: jest.fn(),
};
const flat = (node: { props: { style?: unknown } }) => StyleSheet.flatten(node.props.style as object) as Record<string, unknown>;

/** How many SVG icons are on screen: only the ticks of concluded buttons draw one here. */
const ticks = () => {
  const walk = (node: unknown): number => {
    if (!node || typeof node !== 'object') return 0;
    if (Array.isArray(node)) return node.reduce((sum: number, child) => sum + walk(child), 0);
    const element = node as { type: string; children?: unknown };
    return (element.type.includes('RNSVGSvgView') ? 1 : 0) + walk(element.children);
  };
  return walk(screen.toJSON());
};

/** The tick badges: absolute boxes pinned to the top right corner of a button. */
const corners = () => {
  const walk = (node: unknown): number => {
    if (!node || typeof node !== 'object') return 0;
    if (Array.isArray(node)) return node.reduce((sum: number, child) => sum + walk(child), 0);
    const element = node as { props?: { style?: unknown }; children?: unknown };
    const style = StyleSheet.flatten(element.props?.style as object) as { position?: string; top?: number; right?: number } | undefined;
    return (style?.position === 'absolute' && (style.top ?? 0) < 0 && (style.right ?? 0) < 0 ? 1 : 0) + walk(element.children);
  };
  return walk(screen.toJSON());
};

beforeEach(() => jest.clearAllMocks());
afterEach(() => {
  (globalThis as { testFontScale?: number }).testFontScale = undefined;
});

describe('SETLAY-10: one field per repetition', () => {
  it('lists "Repetição N" in order, with "Anterior" beside each label and no column header', async () => {
    await render(<SetTable {...props} />);

    expect(screen.getAllByLabelText(/^Repetição \d, carga em kg/).map((node) => node.props.accessibilityLabel)).toEqual([
      'Repetição 1, carga em kg',
      'Repetição 2, carga em kg',
      'Repetição 3, carga em kg',
      'Repetição 4, carga em kg',
    ]);
    expect(screen.getByText('Repetição 3')).toBeTruthy();
    expect(screen.getByText('Anterior: 15 kg')).toBeTruthy();
    expect(screen.getByText('Anterior: —')).toBeTruthy(); // set 2 has no record
    expect(screen.getByLabelText('Anterior: sem registro')).toBeTruthy();
    expect(screen.queryByText('Série', { exact: true, includeHiddenElements: true })).toBeNull();
    expect(screen.queryByText('KG', { includeHiddenElements: true })).toBeNull();
    expect(screen.queryByLabelText(/^Carga da série/)).toBeNull();
  });

  it('"Anterior" sits on the label row, after the label, both centered over the box (UXS-43)', async () => {
    await render(<SetTable {...props} />);

    const row = screen.getByText('Repetição 1').parent as unknown as {
      props: { style?: unknown };
      children: { props: { children?: unknown } }[];
    };
    expect(flat(row)).toMatchObject({ flexDirection: 'row', justifyContent: 'center' });
    expect(flat(screen.getByText('Repetição 1'))).toMatchObject({ textAlign: 'center' });
    expect(flat(screen.getByText('Anterior: 15 kg'))).toMatchObject({ textAlign: 'center' });
    expect(row.children.map((child) => child.props.children)).toEqual(['Repetição 1', 'Anterior: 15 kg']);
  });

  it('has as many fields as the pyramid has values', async () => {
    await render(
      <SetTable
        {...props}
        exercise={{ planned_sets: 9, planned_reps: '15-12' }}
        loads={['10', '12']}
        checked={[false, false]}
        previous={['', '']}
      />,
    );

    expect(screen.getAllByLabelText(/^Repetição \d, carga em kg/)).toHaveLength(2);
    expect(screen.getAllByRole('checkbox')).toHaveLength(2);
  });

  it('typing reaches the change handler with the index of the field', async () => {
    await render(<SetTable {...props} />);

    await fireEvent.changeText(screen.getByLabelText('Repetição 3, carga em kg'), '36');

    expect(props.onLoadChange).toHaveBeenCalledWith(2, '36');
  });
});

describe('SETLAY-11, SETLAY-12: the numbered buttons', () => {
  it('shows buttons 1 to 4 in a row centered on the screen, and tapping one reports its set', async () => {
    await render(<SetTable {...props} />);

    expect(screen.getAllByRole('checkbox').map((node) => node.props.accessibilityLabel)).toEqual([
      'Série 1',
      'Série 2',
      'Série 3',
      'Série 4',
    ]);
    ['1', '2', '3', '4'].forEach((digit) => expect(screen.getByText(digit)).toBeTruthy());
    const row = flat(screen.getByTestId('pyramid-numbers'));
    expect(row).toMatchObject({ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' });
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Série 3' }));

    expect(props.onToggle).toHaveBeenCalledWith(2);
    expect(props.onToggle).toHaveBeenCalledTimes(1);
  });

  it('every button is at least as big as a touch target', async () => {
    await render(<SetTable {...props} />);

    screen.getAllByRole('checkbox').forEach((node) => expect(flat(node).minWidth).toBeGreaterThanOrEqual(44));
  });
});

describe('SETLAY-13: a concluded set', () => {
  it('fills the button with the success color, keeps its number and adds a tick, while the field stays editable', async () => {
    await render(<SetTable {...props} checked={[true, true, false, false]} />);

    const done = screen.getByRole('checkbox', { name: 'Série 1' });
    const open = screen.getByRole('checkbox', { name: 'Série 3' });
    expect(done.props.accessibilityState).toMatchObject({ checked: true });
    expect(open.props.accessibilityState).toMatchObject({ checked: false });
    expect(flat(done).backgroundColor).toBe(palette.light.success);
    expect(flat(open).backgroundColor).toBe(palette.light.surface);
    expect(flat(screen.getByText('1')).color).toBe(palette.light.onPrimary); // the number stays readable on the green
    expect(flat(screen.getByText('3')).color).toBe(palette.light.text);
    expect(corners()).toBe(2);
    expect(ticks()).toBe(2); // one tick on the corner of each concluded button, none on the open ones
    expect(screen.getByLabelText('Repetição 1, carga em kg').props.editable).not.toBe(false);
  });
});

describe('UXS-42: − and + beside each load', () => {
  const less = (n: number) => screen.getByRole('button', { name: `Diminuir repetição ${n} em 2,5 kg` });
  const more = (n: number) => screen.getByRole('button', { name: `Aumentar repetição ${n} em 2,5 kg` });

  it('gives every repetition its own − and +, at least 44 pt wide and tall', async () => {
    await render(<SetTable {...props} />);

    for (const n of [1, 2, 3, 4]) {
      for (const button of [less(n), more(n)]) expect(flat(button)).toMatchObject({ width: 44, minHeight: 44 });
    }
  });

  it('"+" and "−" change only that repetition by 2,5 kg', async () => {
    await render(<SetTable {...props} />);

    await fireEvent.press(more(2));
    expect(props.onLoadChange).toHaveBeenLastCalledWith(1, '32,5');
    await fireEvent.press(less(3));
    expect(props.onLoadChange).toHaveBeenLastCalledWith(2, '31,5');
    expect(props.onLoadChange).toHaveBeenCalledTimes(2);
  });

  it('on an empty field "+" starts from the previous load of that repetition, or from 0', async () => {
    await render(<SetTable {...props} loads={['', '', '', '']} />);

    await fireEvent.press(more(1));
    expect(props.onLoadChange).toHaveBeenLastCalledWith(0, '17,5');
    await fireEvent.press(more(2));
    expect(props.onLoadChange).toHaveBeenLastCalledWith(1, '2,5');
  });

  it('"−" is off at 0 and with nothing typed, "+" is off at 999, and an invalid text turns both off', async () => {
    await render(<SetTable {...props} loads={['', '0', '999', 'abc']} />);

    expect(less(1).props.accessibilityState.disabled).toBe(true);
    expect(less(2).props.accessibilityState.disabled).toBe(true);
    expect(more(2).props.accessibilityState.disabled).toBe(false);
    expect(more(3).props.accessibilityState.disabled).toBe(true);
    expect(less(3).props.accessibilityState.disabled).toBe(false);
    expect(less(4).props.accessibilityState.disabled).toBe(true);
    expect(more(4).props.accessibilityState.disabled).toBe(true);
  });

  it('is off while only showing', async () => {
    await render(<SetTable {...props} disabled />);

    expect(more(1).props.accessibilityState.disabled).toBe(true);
    expect(less(1).props.accessibilityState.disabled).toBe(true);
  });

  it('keeps the field small, room for three digits, and centered between the buttons', async () => {
    await render(<SetTable {...props} />);

    expect(flat(screen.getByLabelText('Repetição 1, carga em kg'))).toMatchObject({ maxWidth: 88, flex: 1 });
    expect(flat(screen.getByLabelText('Repetição 1, carga em kg').parent as never)).toMatchObject({
      flexDirection: 'row',
      justifyContent: 'center',
    });
  });
});

describe('SETLAY-14, UXS-41, UXS-42: an empty field', () => {
  it('asks for "kg" in every empty field, whatever the others hold', async () => {
    await render(<SetTable {...props} loads={['10', '20', '', '']} />);

    for (const index of [3, 4]) expect(screen.getByLabelText(`Repetição ${index}, carga em kg`).props.placeholder).toBe('kg');
  });

  it('leaving it empty means bodyweight, and says so to the screen reader', async () => {
    await render(<SetTable {...props} loads={['', '', '30', '']} />);

    for (const index of [1, 2, 3, 4]) {
      expect(screen.getByLabelText(`Repetição ${index}, carga em kg`).props.accessibilityHint).toBe('Deixe vazio para peso corporal.');
    }
    expect(screen.getByLabelText('Repetição 1, carga em kg').props.placeholder).toBe('kg');
  });
});

describe('SETLAY-15: an invalid load', () => {
  it('writes "Repetição N: ..." under the list and highlights only that field', async () => {
    await render(<SetTable {...props} loads={['20', 'abc', '34', '1000']} />);

    expect(screen.getByText('Repetição 2: informe uma carga válida (0 a 999 kg).')).toBeTruthy();
    expect(screen.getByText('Repetição 4: informe uma carga válida (0 a 999 kg).')).toBeTruthy();
    expect(screen.queryByText(/Repetição 1:|Repetição 3:/)).toBeNull();
    expect(flat(screen.getByLabelText('Repetição 2, carga em kg')).borderColor).toBe(palette.light.danger);
    expect(flat(screen.getByLabelText('Repetição 3, carga em kg')).borderColor).not.toBe(palette.light.danger);
  });
});

describe('UXS-45: no field is highlighted as the next set', () => {
  it('concluding a set does not mark any field, in any order', async () => {
    const view = await render(<SetTable {...props} checked={[false, false, false, false]} />);
    for (const checked of [
      [true, false, false, false],
      [true, true, false, false],
      [true, true, true, false],
    ]) {
      await view.rerender(<SetTable {...props} checked={checked} />);
      for (const n of [1, 2, 3, 4]) {
        const field = flat(screen.getByLabelText(`Repetição ${n}, carga em kg`));
        expect(field).toMatchObject({ borderWidth: 1, borderColor: palette.light.borderStrong });
      }
    }
  });

  it('a field with an invalid load still shows the danger border', async () => {
    await render(<SetTable {...props} loads={['abc', '', '', '']} checked={[false, false, false, false]} />);

    expect(flat(screen.getByLabelText('Repetição 1, carga em kg')).borderColor).toBe(palette.light.danger);
  });
});

describe('large text and tokens', () => {
  it('keeps the fields and the buttons with letters at 200%', async () => {
    (globalThis as { testFontScale?: number }).testFontScale = 2;
    await render(<SetTable {...props} />);

    expect(screen.getAllByLabelText(/^Repetição \d, carga em kg/)).toHaveLength(4);
    expect(flat(screen.getByTestId('pyramid-numbers')).flexWrap).toBe('wrap');
  });

  it('colors come only from the theme (no hexadecimal in the files)', () => {
    ['pyramid-sets.tsx', 'set-number.tsx'].forEach((file) => {
      const source = fs.readFileSync(path.join(__dirname, '../../src/features/training/components', file), 'utf8');
      expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}/);
      expect(source).toContain('useTheme');
    });
  });
});

describe('SETLAY-10, SINGLE-01: only a pyramid has a field per repetition', () => {
  it('an exercise that is not a pyramid has one load field and no "Repetição N"', async () => {
    await render(
      <SetTable
        {...props}
        exercise={{ planned_sets: 3, planned_reps: '10 a 12' }}
        loads={['20', '20', '20']}
        checked={[false, false, false]}
        previous={['', '', '']}
      />,
    );

    expect(screen.getAllByLabelText('Carga (kg)')).toHaveLength(1);
    expect(screen.queryByLabelText(/^Repetição \d, carga em kg/)).toBeNull();
  });
});
