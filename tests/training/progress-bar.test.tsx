import fs from 'fs';
import path from 'path';

import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { ProgressBar } from '@/features/training/components/progress-bar';

describe('TRAIN-10: ProgressBar', () => {
  it('shows "2 de 5 exercícios"', async () => {
    await render(<ProgressBar done={2} total={5} />);

    expect(screen.getByText('2 de 5 exercícios')).toBeTruthy();
  });

  it('exposes min, max and now through accessibilityValue', async () => {
    await render(<ProgressBar done={2} total={5} />);

    expect(screen.getByRole('progressbar').props.accessibilityValue).toMatchObject({ min: 0, max: 5, now: 2 });
  });

  it.each([
    [0, 5, '0%'],
    [2, 5, '40%'],
    [5, 5, '100%'],
  ])('%i of %i fills %s of the track', async (done, total, width) => {
    await render(<ProgressBar done={done} total={total} />);

    const fill = StyleSheet.flatten(screen.getByTestId('progress-fill').props.style);
    expect(fill.width).toBe(width);
  });

  it('0 de 0 does not break: text, empty fill and a valid accessibilityValue', async () => {
    await render(<ProgressBar done={0} total={0} />);

    expect(screen.getByText('0 de 0 exercícios')).toBeTruthy();
    expect(StyleSheet.flatten(screen.getByTestId('progress-fill').props.style).width).toBe('0%');
    expect(screen.getByRole('progressbar').props.accessibilityValue).toMatchObject({ min: 0, max: 0, now: 0 });
  });

  it('never fills past the track when done exceeds total', async () => {
    await render(<ProgressBar done={7} total={5} />);

    expect(StyleSheet.flatten(screen.getByTestId('progress-fill').props.style).width).toBe('100%');
  });

  it('colors come only from the theme (no hexadecimal in the file)', () => {
    const source = fs.readFileSync(path.join(__dirname, '../../src/features/training/components/progress-bar.tsx'), 'utf8');

    expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}/);
    expect(source).toContain('useTheme');
  });
});
