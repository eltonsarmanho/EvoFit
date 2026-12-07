import fs from 'fs';
import path from 'path';

import { fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

import { RestTimer } from '@/features/training/components/rest-timer';

type Timer = { remaining: number; running: boolean; finished: boolean; skip: () => void };
const idle = (skip = jest.fn()): Timer => ({ remaining: 0, running: false, finished: false, skip });
const counting = (remaining: number, skip = jest.fn()): Timer => ({ remaining, running: true, finished: false, skip });
const done = (skip = jest.fn()): Timer => ({ remaining: 0, running: false, finished: true, skip });

describe('TRAIN-45: the countdown', () => {
  it('shows the seconds left while it runs', async () => {
    await render(<RestTimer seconds={60} timer={counting(42)} />);

    expect(screen.getByText('Descanso: 42 s')).toBeTruthy();
  });

  it('shows nothing before a rest starts', async () => {
    await render(<RestTimer seconds={60} timer={idle()} />);

    expect(screen.queryByText(/Descanso/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Pular descanso' })).toBeNull();
  });

  it('shows nothing when the exercise has no rest (seconds null)', async () => {
    await render(<RestTimer seconds={null} timer={counting(10)} />);

    expect(screen.queryByText(/Descanso/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Pular descanso' })).toBeNull();
  });
});

describe('TRAIN-48: skipping', () => {
  it('"Pular descanso" calls skip once', async () => {
    const skip = jest.fn();
    await render(<RestTimer seconds={60} timer={counting(42, skip)} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Pular descanso' }));

    expect(skip).toHaveBeenCalledTimes(1);
  });
});

describe('TRAIN-47: the end', () => {
  it('shows "Descanso concluído" when the count ends', async () => {
    await render(<RestTimer seconds={60} timer={done()} />);

    expect(screen.getByText('Descanso concluído')).toBeTruthy();
    expect(screen.queryByText(/Descanso: /)).toBeNull();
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
