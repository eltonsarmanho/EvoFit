import fs from 'fs';
import path from 'path';

import { fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, StyleSheet } from 'react-native';

import { RestTimer } from '@/features/training/components/rest-timer';
import { palette } from '@/theme/tokens';

type Timer = { remaining: number; running: boolean; finished: boolean; skip: () => void; extend: () => void };
const idle = (skip = jest.fn(), extend = jest.fn()): Timer => ({ remaining: 0, running: false, finished: false, skip, extend });
const counting = (remaining: number, skip = jest.fn(), extend = jest.fn()): Timer => ({ remaining, running: true, finished: false, skip, extend });
const done = (skip = jest.fn(), extend = jest.fn()): Timer => ({ remaining: 0, running: false, finished: true, skip, extend });

describe('TRAIN-45: the countdown', () => {
  it('SETROW-30: shows "Descanso" and the time left as mm:ss while it runs', async () => {
    await render(<RestTimer seconds={90} timer={counting(72)} />);

    expect(screen.getByText('Descanso')).toBeTruthy();
    expect(screen.getByText('01:12')).toBeTruthy();
    expect(screen.getByRole('button', { name: '+15 s' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Pular' })).toBeTruthy();
  });

  it('SETROW-34: reads the time left as minutes and seconds in words', async () => {
    await render(<RestTimer seconds={90} timer={counting(72)} />);

    expect(screen.getByLabelText('Descanso: 1 minuto e 12 segundos').props.children).toBe('01:12');
  });

  it('shows nothing before a rest starts', async () => {
    await render(<RestTimer seconds={60} timer={idle()} />);

    expect(screen.queryByText(/Descanso/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Pular' })).toBeNull();
    expect(screen.queryByRole('button', { name: '+15 s' })).toBeNull();
  });

  it('shows nothing when the exercise has no rest (seconds null)', async () => {
    await render(<RestTimer seconds={null} timer={counting(10)} />);

    expect(screen.queryByText(/Descanso/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Pular' })).toBeNull();
    expect(screen.queryByRole('button', { name: '+15 s' })).toBeNull();
  });
});

describe('TRAIN-48: skipping', () => {
  it('SETROW-32: "Pular" calls skip once', async () => {
    const skip = jest.fn();
    await render(<RestTimer seconds={60} timer={counting(42, skip)} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Pular' }));

    expect(skip).toHaveBeenCalledTimes(1);
  });
});

describe('SETROW-31: +15 s', () => {
  it('calls extend once', async () => {
    const extend = jest.fn();
    await render(<RestTimer seconds={60} timer={counting(42, jest.fn(), extend)} />);

    await fireEvent.press(screen.getByRole('button', { name: '+15 s' }));

    expect(extend).toHaveBeenCalledTimes(1);
  });

  it('is disabled when 10 minutes are left', async () => {
    await render(<RestTimer seconds={60} timer={counting(600)} />);

    expect(screen.getByRole('button', { name: '+15 s' }).props.accessibilityState).toMatchObject({ disabled: true });
  });

  it('is still enabled with a little less than 10 minutes left', async () => {
    await render(<RestTimer seconds={60} timer={counting(599)} />);

    expect(screen.getByRole('button', { name: '+15 s' }).props.accessibilityState).toMatchObject({ disabled: false });
  });

  it('says "Mais 15 segundos." and does not repeat the start announcement', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    announce.mockReset();
    const extend = jest.fn();
    const view = await render(<RestTimer seconds={60} timer={counting(40, jest.fn(), extend)} />);
    await fireEvent.press(screen.getByRole('button', { name: '+15 s' }));
    await view.rerender(<RestTimer seconds={60} timer={counting(55, jest.fn(), extend)} />);

    expect(announce.mock.calls).toEqual([['Descanso de 60 segundos.'], ['Mais 15 segundos.']]);
  });
});

describe('TRAIN-47: the end', () => {
  it('shows "Descanso concluído" when the count ends', async () => {
    await render(<RestTimer seconds={60} timer={done()} />);

    expect(screen.getByText('Descanso concluído')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Pular' })).toBeNull();
    expect(screen.queryByRole('button', { name: '+15 s' })).toBeNull();
  });

  it('does not show "Descanso concluído" while counting', async () => {
    await render(<RestTimer seconds={60} timer={counting(5)} />);

    expect(screen.queryByText('Descanso concluído')).toBeNull();
  });
});

it('colors come only from the theme (no hexadecimal in the file)', () => {
  const source = fs.readFileSync(path.join(__dirname, '../../src/features/training/components/rest-timer.tsx'), 'utf8');

  expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  expect(source).toContain('useTheme');
});

describe('HARD-07: the rest is spoken at the start and at the end only', () => {
  it('announces twice for one rest, whatever the seconds that pass', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    announce.mockReset();
    const view = await render(<RestTimer seconds={60} timer={counting(60)} />);
    await view.rerender(<RestTimer seconds={60} timer={counting(59)} />);
    await view.rerender(<RestTimer seconds={60} timer={counting(1)} />);
    await view.rerender(<RestTimer seconds={60} timer={done()} />);

    expect(announce.mock.calls).toEqual([['Descanso de 60 segundos.'], ['Descanso concluído']]);
    expect(screen.toJSON()).not.toHaveProperty('props.accessibilityLiveRegion');
  });
});

it('HARD-07: announces a rest restarted during another one', async () => {
  const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
  announce.mockReset();
  const view = await render(<RestTimer seconds={60} timer={counting(60)} />);
  await view.rerender(<RestTimer seconds={60} timer={counting(40)} />);
  await view.rerender(<RestTimer seconds={60} timer={counting(60)} />);

  expect(announce.mock.calls).toEqual([['Descanso de 60 segundos.'], ['Descanso de 60 segundos.']]);
});

describe('WUI-05, WUI-06, WUI-15: "+15 s" and "Pular" as framed buttons on the time line', () => {
  const style = (name: string) => StyleSheet.flatten(screen.getByRole('button', { name }).props.style);

  it.each(['+15 s', 'Pular'])('"%s" has an outline and at least 44 pt', async (name) => {
    await render(<RestTimer seconds={90} timer={counting(72)} />);

    expect(style(name)).toMatchObject({ borderWidth: 2, borderColor: palette.light.text });
    expect(style(name).minHeight).toBeGreaterThanOrEqual(44);
  });

  it('keeps the time and the buttons in one row that wraps instead of cutting', async () => {
    await render(<RestTimer seconds={90} timer={counting(72)} />);

    let row = screen.getByText('01:12').parent;
    while (row && StyleSheet.flatten(row.props.style)?.flexDirection !== 'row') row = row.parent;

    expect(StyleSheet.flatten(row?.props.style)).toMatchObject({ flexDirection: 'row', flexWrap: 'wrap' });
  });

  it('disables "+15 s" at 10 minutes', async () => {
    await render(<RestTimer seconds={90} timer={counting(600)} />);

    expect(screen.getByRole('button', { name: '+15 s' }).props.accessibilityState).toMatchObject({ disabled: true });
  });
});
