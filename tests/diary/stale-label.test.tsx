import fs from 'fs';
import path from 'path';

import { fireEvent, render, screen } from '@testing-library/react-native';

import { StaleLabel } from '@/features/diary/components/stale-label';

const NOW = new Date(2026, 11, 4, 12, 0, 0);

beforeEach(() => {
  jest.useFakeTimers({ now: NOW, doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask', 'setTimeout', 'clearTimeout'] });
});
afterEach(() => jest.useRealTimers());

describe('DIARY-36: stored-data label', () => {
  it('shows "Atualizado há 3 min" from fetchedAt and exposes it to screen readers', async () => {
    await render(<StaleLabel fetchedAt={NOW.getTime() - 3 * 60_000} onRetry={jest.fn()} />);

    expect(screen.getByText('Atualizado há 3 min')).toBeTruthy();
    expect(screen.getByLabelText('Atualizado há 3 min')).toBeTruthy();
  });

  it('shows hours for older copies', async () => {
    await render(<StaleLabel fetchedAt={NOW.getTime() - 2 * 3_600_000} onRetry={jest.fn()} />);

    expect(screen.getByText('Atualizado há 2 h')).toBeTruthy();
  });

  it('calls onRetry when "Tentar de novo" is tapped', async () => {
    const onRetry = jest.fn();
    await render(<StaleLabel fetchedAt={NOW.getTime()} onRetry={onRetry} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('colors come only from the theme (no hexadecimal in the file)', () => {
    const source = fs.readFileSync(path.join(__dirname, '../../src/features/diary/components/stale-label.tsx'), 'utf8');

    expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}/);
    expect(source).toContain('useTheme');
  });
});
