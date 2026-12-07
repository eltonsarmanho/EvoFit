import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, StyleSheet } from 'react-native';

import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { EditMeasurementForm } from '@/features/evolution/components/measurement-form';
import { ProgressBar } from '@/features/training/components/progress-bar';
import { minTouch } from '@/theme/tokens';

jest.mock('@/features/training/connectivity', () => ({ useIsOnline: () => true }));

const measurement = { id: 1, measurement_date: '2026-12-01', weight: 70, body_fat_percentage: null, waist_cm: null, bmi: null };

describe('HARD-07: touch targets, names and states', () => {
  it('asks 44 pt on iOS, the platform of the test run, and never less for a button', async () => {
    await render(<Button label="Salvar" onPress={jest.fn()} hint="Salva a medição" />);
    const button = screen.getByRole('button', { name: 'Salvar' });

    expect(minTouch).toBe(44);
    expect(StyleSheet.flatten(button.props.style).minHeight).toBe(minTouch);
    expect(button.props.accessibilityHint).toBe('Salva a medição');
  });

  it('reads the progress once, with its numbers', async () => {
    await render(<ProgressBar done={1} total={3} />);

    expect(screen.getByRole('progressbar', { name: '1 de 3 exercícios' }).props.accessibilityValue).toEqual({ min: 0, max: 3, now: 1 });
  });

  it('gives the error of a field with the field itself', async () => {
    await render(<TextField label="Peso (kg)" error="Informe o peso." value="" onChangeText={jest.fn()} />);

    expect(screen.getByLabelText('Peso (kg)').props.accessibilityHint).toBe('Informe o peso.');
  });

  it('moves the screen reader to the title of a form that opens in place', async () => {
    const focus = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockImplementation(() => undefined);
    await render(
      <QueryClientProvider client={new QueryClient()}>
        <EditMeasurementForm measurement={measurement} gone={false} onDone={jest.fn()} onCancel={jest.fn()} />
      </QueryClientProvider>,
    );

    expect(focus).toHaveBeenCalledWith(expect.anything(), 'focus');
    expect(screen.getByRole('header', { name: 'Editar medição' })).toBeTruthy();
  });
});

it('HARD-09: asks 48 dp on Android', () => {
  jest.isolateModules(() => {
    const { Platform } = require('react-native');
    Object.defineProperty(Platform, 'OS', { configurable: true, get: () => 'android' });

    expect(require('@/theme/tokens').minTouch).toBe(48);
  });
});

it('HARD-09: no size of 44 or 48 is written by hand, so Android gets its own from the token', () => {
  const root = path.join(__dirname, '..', '..', 'src');
  const written = (readdirSync(root, { recursive: true }) as string[])
    .filter((file) => /\.tsx?$/.test(file))
    .filter((file) => /\b(width|height|minWidth|minHeight): 4[48]\b/.test(readFileSync(path.join(root, file), 'utf8')));

  expect(written).toEqual([]);
});
