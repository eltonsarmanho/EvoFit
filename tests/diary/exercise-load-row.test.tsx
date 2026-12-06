import fs from 'fs';
import path from 'path';

import { render, screen } from '@testing-library/react-native';

import { ExerciseLoadRow } from '@/features/diary/components/exercise-load-row';

describe('DIARY-16: registered load', () => {
  it('shows "Carga registrada: 40-45kg" and "3 séries"', async () => {
    await render(<ExerciseLoadRow name="Supino" load={{ kind: 'registered', text: '40-45kg', sets: 3 }} />);

    expect(screen.getByText('Supino')).toBeTruthy();
    expect(screen.getByText('Carga registrada: 40-45kg')).toBeTruthy();
    expect(screen.getByText('3 séries')).toBeTruthy();
  });

  it('omits the sets line when there are none', async () => {
    await render(<ExerciseLoadRow name="Supino" load={{ kind: 'registered', text: '85kg', sets: null }} />);

    expect(screen.getByText('Carga registrada: 85kg')).toBeTruthy();
    expect(screen.queryByText('séries', { exact: false })).toBeNull();
  });

  it('shows "Peso corporal" for an empty load', async () => {
    await render(<ExerciseLoadRow name="Barra" load={{ kind: 'registered', text: 'Peso corporal', sets: 4 }} />);

    expect(screen.getByText('Peso corporal')).toBeTruthy();
    expect(screen.queryByText('Sem carga registrada')).toBeNull();
  });
});

describe('DIARY-19: pending draft', () => {
  it('shows the draft load with the "Pendente de envio" badge and never "Sem carga registrada"', async () => {
    await render(<ExerciseLoadRow name="Supino" load={{ kind: 'pending', text: '42kg', sets: 3 }} />);

    expect(screen.getByText('42kg')).toBeTruthy();
    expect(screen.getByText('Pendente de envio')).toBeTruthy();
    expect(screen.queryByText('Sem carga registrada')).toBeNull();
    expect(screen.queryByText('Salvo no servidor')).toBeNull();
  });
});

describe('DIARY-17, DIARY-18, DIARY-24: no load', () => {
  it('shows "Sem carga registrada" for none, with no load text', async () => {
    await render(<ExerciseLoadRow name="Remada" load={{ kind: 'none' }} />);

    expect(screen.getByText('Sem carga registrada')).toBeTruthy();
    expect(screen.queryByText(/^Carga registrada/)).toBeNull();
  });

  it('shows only the name when the load is unknown (the executions failed to load)', async () => {
    await render(<ExerciseLoadRow name="Remada" load={{ kind: 'unknown' }} />);

    expect(screen.getByText('Remada')).toBeTruthy();
    expect(screen.queryByText('Sem carga registrada')).toBeNull();
    expect(screen.queryByText(/^Carga registrada/)).toBeNull();
  });

  it('the component has no way to receive the suggested weight (its props carry no `weight`)', () => {
    const source = fs.readFileSync(path.join(__dirname, '../../src/features/diary/components/exercise-load-row.tsx'), 'utf8');

    expect(source).not.toMatch(/\bweight\b/);
    expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}/);
    expect(source).toContain('useTheme');
  });
});
