import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { SetTable } from '@/features/training/components/set-table';
import { palette } from '@/theme/tokens';

const single = { planned_sets: 3, planned_reps: '12' };
const props = {
  exercise: single,
  loads: ['32,5', '32,5', '32,5'],
  checked: [false, false, false],
  previous: ['30', '30', '30'],
  onLoadChange: jest.fn(),
  onLoadAllChange: jest.fn(),
  onToggle: jest.fn(),
};
const style = (node: { props: { style?: unknown } }) => StyleSheet.flatten(node.props.style as object) as Record<string, unknown>;
const field = () => screen.getByLabelText('Carga (kg)');
const less = () => screen.getByRole('button', { name: 'Diminuir carga em 2,5 kg' });
const more = () => screen.getByRole('button', { name: 'Aumentar carga em 2,5 kg' });

beforeEach(() => jest.clearAllMocks());
afterEach(() => {
  (globalThis as { testFontScale?: number }).testFontScale = undefined;
});

describe('SINGLE-01: one load, then the numbers', () => {
  it('shows "Anterior", one field between − and + and one button per set', async () => {
    await render(<SetTable {...props} />);

    expect(screen.queryByText('Carga (kg)')).toBeNull(); // UXS-44: the field already says it
    expect(screen.getByText('Anterior: 30 kg')).toBeTruthy();
    expect(screen.getAllByLabelText('Carga (kg)')).toHaveLength(1);
    expect(less()).toBeTruthy();
    expect(more()).toBeTruthy();
    // UXS-05: the line about bodyweight only shows with an empty field.
    expect(screen.queryByText(/peso corporal/)).toBeNull();
    expect(screen.getAllByRole('checkbox').map((node) => node.props.accessibilityLabel)).toEqual(['Série 1', 'Série 2', 'Série 3']);
  });

  it('has no table, header or field per set', async () => {
    await render(<SetTable {...props} />);

    expect(screen.queryByLabelText(/^Carga da série/)).toBeNull();
    expect(screen.queryByText('KG', { includeHiddenElements: true })).toBeNull();
    expect(screen.queryByText('Série', { exact: true, includeHiddenElements: true })).toBeNull();
    expect(screen.queryByText(/^Reps/, { includeHiddenElements: true })).toBeNull();
    expect(screen.queryByTestId('set-row-0')).toBeNull();
  });

  it('writes "Anterior" with a comma, "—" and a spoken "sem registro" where there is none', async () => {
    await render(<SetTable {...props} previous={['17.5', '17.5', '17.5']} />);
    expect(screen.getByText('Anterior: 17,5 kg')).toBeTruthy();

    await render(<SetTable {...props} previous={['', '', '']} />);
    expect(screen.getByLabelText('Anterior: sem registro').props.children).toBe('Anterior: —');
  });

  it('writes the previous loads in order when they differ', async () => {
    await render(<SetTable {...props} previous={['10', '20', '30']} />);

    expect(screen.getByText('Anterior: 10-20-30 kg')).toBeTruthy();
  });

  it('centers "Anterior" alone above the field, with no "Carga (kg)" label', async () => {
    await render(<SetTable {...props} />);

    const block = screen.getByText('Anterior: 30 kg').parent as unknown as { props: { style?: unknown }; children: { props: { children?: unknown } }[] };
    expect(style(block)).toMatchObject({ alignItems: 'center' });
    expect(block.children.map((child) => child.props.children)).toEqual(['Anterior: 30 kg']);
  });

  it('puts − before the field and + after it, on one row', async () => {
    await render(<SetTable {...props} />);

    const row = field().parent as unknown as { props: { style?: unknown }; children: { props: { accessibilityLabel?: string } }[] };
    expect(style(row)).toMatchObject({ flexDirection: 'row' });
    expect(row.children.map((child) => child.props.accessibilityLabel)).toEqual(['Diminuir carga em 2,5 kg', 'Carga (kg)', 'Aumentar carga em 2,5 kg']);
  });
});

describe('SINGLE-02: the numbered buttons', () => {
  it('lists the hint and centers a wrapping row', async () => {
    await render(<SetTable {...props} />);

    expect(screen.getByText('Toque no número ao terminar a série')).toBeTruthy();
    expect(style(screen.getByTestId('set-numbers'))).toMatchObject({ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' });
  });

  it('a tap on the number reports the set', async () => {
    await render(<SetTable {...props} />);

    await fireEvent.press(screen.getByRole('checkbox', { name: 'Série 2' }));

    expect(props.onToggle).toHaveBeenCalledWith(1);
  });

  it('a concluded set is a success button that keeps its number and carries the tick', async () => {
    await render(<SetTable {...props} checked={[true, false, false]} />);

    const done = screen.getByRole('checkbox', { name: 'Série 1' });
    expect(done.props.accessibilityState).toMatchObject({ checked: true });
    expect(style(done).backgroundColor).toBe(palette.light.success);
    expect(screen.getByText('1')).toBeTruthy();
    expect(screen.getByRole('checkbox', { name: 'Série 2' }).props.accessibilityState).toMatchObject({ checked: false });
  });

  it('shows one button for an exercise of one set', async () => {
    await render(<SetTable {...props} exercise={{ planned_sets: 1, planned_reps: '12' }} loads={['']} checked={[false]} previous={['']} />);

    expect(screen.getAllByRole('checkbox')).toHaveLength(1);
  });
});

describe('SINGLE-03: typing', () => {
  it('reports the text for every set', async () => {
    await render(<SetTable {...props} />);

    await fireEvent.changeText(field(), '40');

    expect(props.onLoadAllChange).toHaveBeenCalledWith('40');
    expect(props.onLoadChange).not.toHaveBeenCalled();
  });

  it('centers the text of the field', async () => {
    await render(<SetTable {...props} />);

    expect(style(field()).textAlign).toBe('center');
  });

  it('shows the load of the first set and opens the decimal keyboard', async () => {
    await render(<SetTable {...props} loads={['25', '30', '30']} />);

    expect(field().props.value).toBe('25');
    expect(field().props.keyboardType).toBe('decimal-pad');
  });
});

describe('SINGLE-04: − and +', () => {
  it('+ adds 2,5 kg and writes it with a comma', async () => {
    await render(<SetTable {...props} loads={['17,5', '17,5', '17,5']} />);

    await fireEvent.press(more());

    expect(props.onLoadAllChange).toHaveBeenCalledWith('20');
  });

  it('− subtracts 2,5 kg', async () => {
    await render(<SetTable {...props} />);

    await fireEvent.press(less());

    expect(props.onLoadAllChange).toHaveBeenCalledWith('30');
  });

  it('+ on an empty field starts from the previous load', async () => {
    await render(<SetTable {...props} loads={['', '', '']} previous={['15', '15', '15']} />);

    await fireEvent.press(more());

    expect(props.onLoadAllChange).toHaveBeenCalledWith('17,5');
  });

  it('+ on an empty field without a previous load starts from 0', async () => {
    await render(<SetTable {...props} loads={['', '', '']} previous={['', '', '']} />);

    await fireEvent.press(more());

    expect(props.onLoadAllChange).toHaveBeenCalledWith('2,5');
  });

  it('− stops at 0 and + at 999', async () => {
    await render(<SetTable {...props} loads={['1']} checked={[false]} />);
    await fireEvent.press(less());
    expect(props.onLoadAllChange).toHaveBeenLastCalledWith('0');

    await render(<SetTable {...props} loads={['998']} checked={[false]} />);
    await fireEvent.press(more());
    expect(props.onLoadAllChange).toHaveBeenLastCalledWith('999');
  });
});

describe('SINGLE-05: when − and + are off', () => {
  it('− is off for an empty field and for 0, + is on', async () => {
    await render(<SetTable {...props} loads={['', '', '']} />);
    expect(less().props.accessibilityState).toMatchObject({ disabled: true });
    expect(more().props.accessibilityState).toMatchObject({ disabled: false });

    await render(<SetTable {...props} loads={['0']} checked={[false]} />);
    expect(less().props.accessibilityState).toMatchObject({ disabled: true });
  });

  it('+ is off at 999, − is on', async () => {
    await render(<SetTable {...props} loads={['999']} checked={[false]} />);

    expect(more().props.accessibilityState).toMatchObject({ disabled: true });
    expect(less().props.accessibilityState).toMatchObject({ disabled: false });
  });

  it('both are off for an invalid text, and a tap changes nothing', async () => {
    await render(<SetTable {...props} loads={['25a']} checked={[false]} />);

    expect(less().props.accessibilityState).toMatchObject({ disabled: true });
    expect(more().props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(more());
    expect(props.onLoadAllChange).not.toHaveBeenCalled();
  });

  it('a tap on a button that is off changes nothing, on an empty field or at 0 or 999', async () => {
    await render(<SetTable {...props} loads={['', '', '']} />);
    await fireEvent.press(less());
    await render(<SetTable {...props} loads={['0']} checked={[false]} />);
    await fireEvent.press(less());
    await render(<SetTable {...props} loads={['999']} checked={[false]} />);
    await fireEvent.press(more());

    expect(props.onLoadAllChange).not.toHaveBeenCalled();
  });

  it('both are on for a valid load in the middle', async () => {
    await render(<SetTable {...props} />);

    expect(less().props.accessibilityState).toMatchObject({ disabled: false });
    expect(more().props.accessibilityState).toMatchObject({ disabled: false });
  });
});

describe('SINGLE-06: an invalid load', () => {
  it('says so, highlights the field and shows no message while the load is valid', async () => {
    await render(<SetTable {...props} loads={['25a', '25a', '25a']} />);

    expect(screen.getByRole('alert').props.children).toBe('Carga: informe uma carga válida (0 a 999 kg).');
    expect(style(field()).borderColor).toBe(palette.light.danger);
  });

  it('shows no message for a valid or empty load', async () => {
    await render(<SetTable {...props} />);
    expect(screen.queryByRole('alert')).toBeNull();

    await render(<SetTable {...props} loads={['', '', '']} />);
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('SINGLE-07: speech and the empty field', () => {
  it('names the field, tells what it means, and asks for "Carga em kg" when empty', async () => {
    await render(<SetTable {...props} loads={['', '', '']} />);

    expect(field().props.accessibilityHint).toBe('Vale para todas as séries. Deixe vazio para peso corporal.');
    expect(field().props.placeholder).toBe('Carga em kg');
  });

  it('gives − and + at least 52 points of width and the minimum touch height', async () => {
    await render(<SetTable {...props} />);

    for (const button of [less(), more()]) {
      expect(style(button).width).toBeGreaterThanOrEqual(52);
      expect(style(button).minHeight).toBeGreaterThanOrEqual(44);
    }
    expect(style(field()).minHeight).toBeGreaterThanOrEqual(44);
  });

  it('highlights the field only while it is empty and a set is still open', async () => {
    await render(<SetTable {...props} loads={['', '', '']} />);
    expect(style(field())).toMatchObject({ borderColor: palette.light.primary, borderWidth: 2 });

    await render(<SetTable {...props} />);
    expect(style(field()).borderWidth).toBe(1);

    await render(<SetTable {...props} loads={['', '', '']} checked={[true, true, true]} />);
    expect(style(field()).borderWidth).toBe(1);

    await render(<SetTable {...props} loads={['', '', '']} checked={[true, false, false]} />);
    expect(style(field())).toMatchObject({ borderColor: palette.light.primary, borderWidth: 2 });
  });
});

describe('SINGLE-10: large text', () => {
  it('keeps the field between − and + on one row and wraps the numbers', async () => {
    (globalThis as { testFontScale?: number }).testFontScale = 2;
    await render(<SetTable {...props} exercise={{ planned_sets: 6, planned_reps: '12' }} loads={Array(6).fill('20')} checked={Array(6).fill(false)} previous={Array(6).fill('')} />);

    const row = field().parent as unknown as { props: { style?: unknown } };
    expect(style(row)).toMatchObject({ flexDirection: 'row' });
    expect(style(screen.getByTestId('set-numbers'))).toMatchObject({ flexWrap: 'wrap', justifyContent: 'center' });
    expect(screen.getAllByRole('checkbox')).toHaveLength(6);
  });
});

describe('UXS-05: the date of the last session', () => {
  it('goes inside "Anterior" of a normal exercise', async () => {
    await render(<SetTable {...props} previousDate="14/12" />);

    expect(screen.getByText('Anterior: 30 kg em 14/12')).toBeTruthy();
  });

  it('goes once above the fields of a pyramid, and only with a previous load', async () => {
    const pyramid = { planned_sets: 3, planned_reps: '15-12-10' };
    const view = await render(<SetTable {...props} exercise={pyramid} previousDate="14/12" />);
    expect(screen.getByText('Anterior: cargas de 14/12')).toBeTruthy();

    await view.rerender(<SetTable {...props} exercise={pyramid} previous={['', '', '']} previousDate="14/12" />);
    expect(screen.queryByText('Anterior: cargas de 14/12')).toBeNull();
  });
});

describe('UXS-40: a pyramid of three or four in two columns', () => {
  const four = { planned_sets: 4, planned_reps: '15-12-10-8' };
  const fourProps = { ...props, exercise: four, loads: ['40', '45', '50', '55'], checked: Array(4).fill(false), previous: Array(4).fill('') };

  const lineOf = (index: number) => screen.getByTestId(`pyramid-field-${index}`).parent as unknown as { props: { testID: string; style?: unknown } };

  it('puts the four fields in two lines of two, in order, spread apart, each cell 48% wide, keeping the 44 pt field', async () => {
    await render(<SetTable {...fourProps} />);

    expect(screen.getAllByTestId(/^pyramid-row-/)).toHaveLength(2);
    expect(style(screen.getByTestId('pyramid-row-0'))).toMatchObject({ flexDirection: 'row', justifyContent: 'space-between' });
    expect(style(screen.getByTestId('pyramid-row-1'))).toMatchObject({ flexDirection: 'row', justifyContent: 'space-between' });
    for (const index of [0, 1, 2, 3]) {
      expect(lineOf(index).props.testID).toBe(`pyramid-row-${Math.floor(index / 2)}`);
      expect(style(screen.getByTestId(`pyramid-field-${index}`))).toMatchObject({ width: '48%' });
      expect(screen.getByLabelText(`Repetição ${index + 1}, carga em kg`).props.value).toBe(['40', '45', '50', '55'][index]);
    }
    expect(style(screen.getByLabelText('Repetição 1, carga em kg')).minHeight).toBeGreaterThanOrEqual(44);
  });

  it('centers the typed load and the hint inside every box', async () => {
    await render(<SetTable {...fourProps} />);

    for (const index of [1, 2, 3, 4]) expect(style(screen.getByLabelText(`Repetição ${index}, carga em kg`)).textAlign).toBe('center');
  });

  it('a pyramid of three has Repetição 1 and 2 on the first line and Repetição 3 alone and centered below, as wide as the others', async () => {
    const three = { planned_sets: 3, planned_reps: '15-12-10' };
    await render(<SetTable {...fourProps} exercise={three} loads={['40', '45', '50']} checked={[false, false, false]} previous={['', '', '']} />);

    expect(screen.getAllByTestId(/^pyramid-row-/)).toHaveLength(2);
    expect(style(screen.getByTestId('pyramid-row-0'))).toMatchObject({ flexDirection: 'row', justifyContent: 'space-between' });
    expect(style(screen.getByTestId('pyramid-row-1'))).toMatchObject({ flexDirection: 'row', justifyContent: 'center' });
    expect([0, 1, 2].map((index) => lineOf(index).props.testID)).toEqual(['pyramid-row-0', 'pyramid-row-0', 'pyramid-row-1']);
    for (const index of [0, 1, 2]) expect(style(screen.getByTestId(`pyramid-field-${index}`))).toMatchObject({ width: '48%' });
  });

  it.each([
    ['two', { planned_sets: 2, planned_reps: '15-12' }, ['40', '45']],
    ['five', { planned_sets: 5, planned_reps: '15-12-10-8-6' }, ['40', '45', '50', '55', '60']],
  ])('a pyramid of %s stays a single column', async (_name, exercise, loads) => {
    await render(<SetTable {...fourProps} exercise={exercise} loads={loads} checked={loads.map(() => false)} previous={loads.map(() => '')} />);

    expect(screen.getAllByTestId(/^pyramid-row-/)).toHaveLength(loads.length);
    expect(style(screen.getByTestId('pyramid-row-0'))?.flexDirection).toBeUndefined();
    expect(style(screen.getByTestId('pyramid-field-0')).width).toBeUndefined();
  });

  it('with large text it goes back to one column', async () => {
    (globalThis as { testFontScale?: number }).testFontScale = 2;
    await render(<SetTable {...fourProps} />);

    expect(screen.getAllByTestId(/^pyramid-row-/)).toHaveLength(4);
    expect(style(screen.getByTestId('pyramid-row-0'))?.flexDirection).toBeUndefined();
    expect(style(screen.getByTestId('pyramid-field-0')).width).toBeUndefined();
  });
});
