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
  it('lists "Carga da repetição N (kg)" in order, with "Anterior" beside each label and no column header', async () => {
    await render(<SetTable {...props} />);

    expect(screen.getAllByLabelText(/^Carga da repetição/).map((node) => node.props.accessibilityLabel)).toEqual([
      'Carga da repetição 1 (kg)',
      'Carga da repetição 2 (kg)',
      'Carga da repetição 3 (kg)',
      'Carga da repetição 4 (kg)',
    ]);
    expect(screen.getByText('Carga da repetição 3 (kg)')).toBeTruthy();
    expect(screen.getByText('Anterior: 15 kg')).toBeTruthy();
    expect(screen.getByText('Anterior: —')).toBeTruthy(); // set 2 has no record
    expect(screen.getByLabelText('Anterior: sem registro')).toBeTruthy();
    expect(screen.queryByText('Série', { exact: true, includeHiddenElements: true })).toBeNull();
    expect(screen.queryByText('KG', { includeHiddenElements: true })).toBeNull();
    expect(screen.queryByLabelText(/^Carga da série/)).toBeNull();
  });

  it('"Anterior" sits on the label row, after the label, pushed to the right', async () => {
    await render(<SetTable {...props} />);

    const row = screen.getByText('Carga da repetição 1 (kg)').parent as unknown as { props: { style?: unknown }; children: { props: { children?: unknown } }[] };
    expect(flat(row)).toMatchObject({ flexDirection: 'row', justifyContent: 'space-between' });
    expect(row.children.map((child) => child.props.children)).toEqual(['Carga da repetição 1 (kg)', 'Anterior: 15 kg']);
  });

  it('has as many fields as the pyramid has values', async () => {
    await render(<SetTable {...props} exercise={{ planned_sets: 9, planned_reps: '15-12' }} loads={['10', '12']} checked={[false, false]} previous={['', '']} />);

    expect(screen.getAllByLabelText(/^Carga da repetição/)).toHaveLength(2);
    expect(screen.getAllByRole('checkbox')).toHaveLength(2);
  });

  it('typing reaches the change handler with the index of the field', async () => {
    await render(<SetTable {...props} />);

    await fireEvent.changeText(screen.getByLabelText('Carga da repetição 3 (kg)'), '36');

    expect(props.onLoadChange).toHaveBeenCalledWith(2, '36');
  });
});

describe('SETLAY-11, SETLAY-12: the numbered buttons', () => {
  it('shows buttons 1 to 4 in a row centered on the screen, and tapping one reports its set', async () => {
    await render(<SetTable {...props} />);

    expect(screen.getAllByRole('checkbox').map((node) => node.props.accessibilityLabel)).toEqual(['Série 1', 'Série 2', 'Série 3', 'Série 4']);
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
    expect(screen.getByLabelText('Carga da repetição 1 (kg)').props.editable).not.toBe(false);
  });
});

describe('SETLAY-14: an empty field', () => {
  it('the hint is the nearest typed load, not the first one', async () => {
    await render(<SetTable {...props} loads={['10', '20', '', '']} />);

    expect(screen.getByLabelText('Carga da repetição 3 (kg)').props.placeholder).toBe('20');
    expect(screen.getByLabelText('Carga da repetição 4 (kg)').props.placeholder).toBe('20');
  });

  it('shows the nearest typed load above as a hint, or "Corpo" without one', async () => {
    await render(<SetTable {...props} loads={['', '', '30', '']} />);

    expect(screen.getByLabelText('Carga da repetição 1 (kg)').props.placeholder).toBe('Corpo');
    expect(screen.getByLabelText('Carga da repetição 2 (kg)').props.placeholder).toBe('Corpo');
    expect(screen.getByLabelText('Carga da repetição 4 (kg)').props.placeholder).toBe('30');
    expect(screen.getByLabelText('Carga da repetição 1 (kg)').props.accessibilityHint).toBe('Deixe vazio para peso corporal.');
    expect(screen.getByLabelText('Carga da repetição 2 (kg)').props.accessibilityHint).toBe('Vazio vale a carga da repetição de cima.');
  });
});

describe('SETLAY-15: an invalid load', () => {
  it('writes "Repetição N: ..." under the list and highlights only that field', async () => {
    await render(<SetTable {...props} loads={['20', 'abc', '34', '1000']} />);

    expect(screen.getByText('Repetição 2: informe uma carga válida (0 a 999 kg).')).toBeTruthy();
    expect(screen.getByText('Repetição 4: informe uma carga válida (0 a 999 kg).')).toBeTruthy();
    expect(screen.queryByText(/Repetição 1:|Repetição 3:/)).toBeNull();
    expect(flat(screen.getByLabelText('Carga da repetição 2 (kg)')).borderColor).toBe(palette.light.danger);
    expect(flat(screen.getByLabelText('Carga da repetição 3 (kg)')).borderColor).not.toBe(palette.light.danger);
  });
});

describe('SETLAY-16: the next set', () => {
  it('the field of the first set not concluded has the thick primary border', async () => {
    await render(<SetTable {...props} checked={[true, false, false, false]} />);

    const next = flat(screen.getByLabelText('Carga da repetição 2 (kg)'));
    expect(next).toMatchObject({ borderColor: palette.light.primary, borderWidth: 2 });
    expect(flat(screen.getByLabelText('Carga da repetição 1 (kg)')).borderWidth).toBe(1);
    expect(flat(screen.getByLabelText('Carga da repetição 3 (kg)')).borderWidth).toBe(1);
  });

  it('with every set concluded no field is highlighted', async () => {
    await render(<SetTable {...props} checked={[true, true, true, true]} />);

    expect(flat(screen.getByLabelText('Carga da repetição 4 (kg)')).borderWidth).toBe(1);
  });
});

describe('large text and tokens', () => {
  it('keeps the fields and the buttons with letters at 200%', async () => {
    (globalThis as { testFontScale?: number }).testFontScale = 2;
    await render(<SetTable {...props} />);

    expect(screen.getAllByLabelText(/^Carga da repetição/)).toHaveLength(4);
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

describe('SETLAY-10: the others keep the table', () => {
  it('an exercise that is not a pyramid still shows the column header and "Carga da série"', async () => {
    await render(<SetTable {...props} exercise={{ planned_sets: 3, planned_reps: '10 a 12' }} loads={['20', '20', '20']} checked={[false, false, false]} previous={['', '', '']} />);

    expect(screen.getAllByLabelText(/^Carga da série/)).toHaveLength(3);
    expect(screen.queryByLabelText(/^Carga da repetição/)).toBeNull();
    expect(screen.getByText('Anterior', { includeHiddenElements: true })).toBeTruthy();
  });
});
