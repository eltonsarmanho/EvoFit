import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { SetTable } from '@/features/training/components/set-table';
import { palette } from '@/theme/tokens';

const single = { planned_sets: 3, planned_reps: '12' };
const props = {
  exercise: single,
  loads: ['32.5', '32.5', '32.5'],
  checked: [false, false, false],
  previous: ['30', '30', '30'],
  onLoadChange: jest.fn(),
  onToggle: jest.fn(),
};
const style = (node: { props: { style?: unknown } }) => StyleSheet.flatten(node.props.style as object) as Record<string, unknown>;

beforeEach(() => jest.clearAllMocks());

describe('SETROW-01: the header and one row per set', () => {
  it('shows the four column names and one row of cells per set', async () => {
    await render(<SetTable {...props} />);

    ['Série', 'Anterior', 'KG', 'Reps'].forEach((name) => expect(screen.getByText(name, { includeHiddenElements: true })).toBeTruthy());
    expect(screen.getAllByRole('checkbox')).toHaveLength(3);
    expect(screen.getAllByLabelText(/^Carga da série/)).toHaveLength(3);
    expect(screen.getAllByLabelText('Anterior: 30 kg')).toHaveLength(3);
  });
});

describe('SETROW-03: typing', () => {
  it('reports the index and the text of the entry that changed', async () => {
    await render(<SetTable {...props} />);

    await fireEvent.changeText(screen.getByLabelText('Carga da série 2 (kg)'), '35');

    expect(props.onLoadChange).toHaveBeenCalledTimes(1);
    expect(props.onLoadChange).toHaveBeenCalledWith(1, '35');
  });

  it('opens the decimal keyboard', async () => {
    await render(<SetTable {...props} />);

    expect(screen.getByLabelText('Carga da série 1 (kg)').props.keyboardType).toBe('decimal-pad');
  });
});

describe('SETROW-04: an invalid load', () => {
  it('says which set and highlights only that field', async () => {
    await render(<SetTable {...props} loads={['32.5', '1000', 'abc']} />);

    expect(screen.getByText('Série 2: informe uma carga válida (0 a 999 kg).')).toBeTruthy();
    expect(screen.getByText('Série 3: informe uma carga válida (0 a 999 kg).')).toBeTruthy();
    expect(style(screen.getByLabelText('Carga da série 2 (kg)')).borderColor).toBe(palette.light.danger);
    expect(style(screen.getByLabelText('Carga da série 1 (kg)')).borderColor).toBe(palette.light.borderStrong);
  });

  it('shows no message while every load is valid, empty included', async () => {
    await render(<SetTable {...props} loads={['', '42,5', '40']} />);

    expect(screen.queryByText(/informe uma carga válida/)).toBeNull();
  });
});

describe('SETROW-05: the hint of an empty entry', () => {
  it('shows the load above, and "Corpo" in the first row or when nothing is typed above', async () => {
    await render(<SetTable {...props} loads={['', '', '']} />);

    expect(screen.getByLabelText('Carga da série 1 (kg)').props.placeholder).toBe('Corpo');
    expect(screen.getByLabelText('Carga da série 3 (kg)').props.placeholder).toBe('Corpo');
  });

  it('an empty set shows the nearest load typed above it', async () => {
    await render(<SetTable {...props} loads={['40', '', '']} />);

    expect(screen.getByLabelText('Carga da série 2 (kg)').props.placeholder).toBe('40');
    expect(screen.getByLabelText('Carga da série 3 (kg)').props.placeholder).toBe('40');
  });
});

describe('SETROW-08: Anterior', () => {
  it('writes the load with a comma, "—" and a spoken "sem registro" where there is none', async () => {
    await render(<SetTable {...props} previous={['37.5', '', '30']} />);

    expect(screen.getByText('37,5 kg')).toBeTruthy();
    expect(screen.getByLabelText('Anterior: sem registro').props.children).toBe('—');
    expect(screen.getByLabelText('Anterior: 30 kg')).toBeTruthy();
  });
});

describe('SETROW-09: Reps', () => {
  it('shows the step of each set of a pyramid', async () => {
    await render(<SetTable {...props} exercise={{ planned_sets: 3, planned_reps: '15-12-10' }} />);

    expect(screen.getAllByLabelText(/^Repetições: /).map((node) => node.props.accessibilityLabel)).toEqual(['Repetições: 15', 'Repetições: 12', 'Repetições: 10']);
  });

  it('is plain text, not an input', async () => {
    await render(<SetTable {...props} />);

    expect(screen.getAllByLabelText('Repetições: 12')).toHaveLength(3);
    expect(screen.getAllByLabelText('Repetições: 12')[0].props.editable).toBeUndefined();
  });

  it('shows "—" when the exercise has no repetitions', async () => {
    await render(<SetTable {...props} exercise={{ planned_sets: 3, planned_reps: null }} />);

    expect(screen.getAllByLabelText('Repetições: sem prescrição')).toHaveLength(3);
    // the eye sees a dash in the Reps column, like in "Anterior" without a record
    expect(screen.getAllByLabelText('Repetições: sem prescrição').map((node) => node.props.children)).toEqual(['—', '—', '—']);
  });
});

describe('SETROW-10, SETROW-11: the tick and the look of a row', () => {
  it('a tap on the tick reports the set', async () => {
    await render(<SetTable {...props} />);

    await fireEvent.press(screen.getByRole('checkbox', { name: 'Série 3' }));

    expect(props.onToggle).toHaveBeenCalledWith(2);
  });

  it('a ticked row has the success border and the first set not ticked has the highlighted border', async () => {
    await render(<SetTable {...props} checked={[true, false, false]} />);
    const row = (index: number) => style(screen.getByTestId(`set-row-${index - 1}`));

    expect(row(1).borderColor).toBe(palette.light.success);
    expect(row(2)).toMatchObject({ borderColor: palette.light.primary, borderWidth: 2 });
    expect(row(3).borderColor).toBe(palette.light.border);
  });

  it('nothing is highlighted once every set is ticked', async () => {
    await render(<SetTable {...props} checked={[true, true, true]} />);

    expect(style(screen.getByTestId('set-row-2')).borderWidth).toBe(1);
  });
});

describe('SETROW-13: large text', () => {
  afterEach(() => {
    (globalThis as { testFontScale?: number }).testFontScale = undefined;
  });

  it('stacks every set in a block with the column names written out', async () => {
    (globalThis as { testFontScale?: number }).testFontScale = 2;
    await render(<SetTable {...props} previous={['30', '', '']} />);

    expect(screen.getByText('Série 1')).toBeTruthy();
    expect(screen.getByText('Anterior: 30 kg')).toBeTruthy();
    expect(screen.getAllByText('Anterior: sem registro')).toHaveLength(2);
    expect(screen.getAllByText('Reps: 12')).toHaveLength(3);
    expect(screen.getAllByText('KG')).toHaveLength(3);
    expect(screen.queryByText('Série', { exact: true, includeHiddenElements: true })).toBeNull();
    expect(screen.queryByText('Reps', { exact: true, includeHiddenElements: true })).toBeNull();
    expect(screen.getAllByRole('checkbox')).toHaveLength(3);
  });

  it('stacks from the large-text boundary (1.5) and not below it', async () => {
    (globalThis as { testFontScale?: number }).testFontScale = 1.49;
    const view = await render(<SetTable {...props} />);
    expect(screen.queryByText('Série 1')).toBeNull();
    expect(screen.getByText('Reps', { includeHiddenElements: true })).toBeTruthy();

    (globalThis as { testFontScale?: number }).testFontScale = 1.5;
    await view.rerender(<SetTable {...props} previous={['30', '30', '30']} />);

    expect(screen.getByText('Série 1')).toBeTruthy();
  });
});

describe('SETROW-01: one set', () => {
  it('shows a single row, whose empty entry has no load above it', async () => {
    await render(<SetTable {...props} exercise={{ planned_sets: 1, planned_reps: '12' }} loads={['']} checked={[false]} previous={['']} />);

    expect(screen.getAllByRole('checkbox')).toHaveLength(1);
    expect(screen.getByLabelText('Carga da série 1 (kg)').props.placeholder).toBe('Corpo');
    expect(screen.getByLabelText('Anterior: sem registro').props.children).toBe('—');
  });
});

describe('SETROW-14: touch and speech', () => {
  it('gives the field and the tick at least the minimum touch size', async () => {
    await render(<SetTable {...props} />);

    expect(style(screen.getByLabelText('Carga da série 1 (kg)')).minHeight).toBeGreaterThanOrEqual(44);
    expect(style(screen.getByRole('checkbox', { name: 'Série 1' })).minHeight).toBeGreaterThanOrEqual(44);
  });

  it('tells what an empty field means', async () => {
    await render(<SetTable {...props} />);

    expect(screen.getByLabelText('Carga da série 1 (kg)').props.accessibilityHint).toBe('Deixe vazio para peso corporal.');
    expect(screen.getByLabelText('Carga da série 2 (kg)').props.accessibilityHint).toBe('Vazio vale a carga da série de cima.');
  });
});
