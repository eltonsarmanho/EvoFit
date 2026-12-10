import fs from 'fs';
import path from 'path';

import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { SetCheck } from '@/features/training/components/set-check';
import { palette } from '@/theme/tokens';

describe('TRAIN-09: SetCheck', () => {
  it('is a checkbox labelled "Série N" (N counts from 1)', async () => {
    await render(<SetCheck index={2} checked={false} onToggle={jest.fn()} />);

    expect(screen.getByRole('checkbox', { name: 'Série 3' })).toBeTruthy();
  });

  it.each([true, false])('exposes accessibilityState.checked = %s', async (checked) => {
    await render(<SetCheck index={0} checked={checked} onToggle={jest.fn()} />);

    expect(screen.getByRole('checkbox', { name: 'Série 1' }).props.accessibilityState).toMatchObject({ checked });
  });

  it('an empty box has an outline of 3:1 and a muted mark, and a ticked one is filled with the success color (HARD-08)', async () => {
    const view = await render(<SetCheck index={2} checked={false} onToggle={jest.fn()} />);
    const empty = StyleSheet.flatten(screen.getByRole('checkbox').props.style);
    expect(empty.borderColor).toBe(palette.light.borderStrong);
    expect(empty.backgroundColor).toBe(palette.light.surface);

    await view.rerender(<SetCheck index={2} checked onToggle={jest.fn()} />);

    const ticked = StyleSheet.flatten(screen.getByRole('checkbox').props.style);
    expect(ticked.backgroundColor).toBe(palette.light.success);
  });

  it('a tap calls onToggle exactly once', async () => {
    const onToggle = jest.fn();
    await render(<SetCheck index={0} checked={false} onToggle={onToggle} />);

    await fireEvent.press(screen.getByRole('checkbox', { name: 'Série 1' }));

    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it('the touch area is at least 44 points', async () => {
    await render(<SetCheck index={0} checked={false} onToggle={jest.fn()} />);

    const style = StyleSheet.flatten(screen.getByRole('checkbox', { name: 'Série 1' }).props.style);
    expect(style.minWidth ?? style.width).toBeGreaterThanOrEqual(44);
    expect(style.minHeight ?? style.height).toBeGreaterThanOrEqual(44);
  });

  it('colors come only from the theme (no hexadecimal in the file)', () => {
    const source = fs.readFileSync(path.join(__dirname, '../../src/features/training/components/set-check.tsx'), 'utf8');

    expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}/);
    expect(source).toContain('useTheme');
  });
});
