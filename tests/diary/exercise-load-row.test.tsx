import fs from 'fs';
import path from 'path';

import { render, screen } from '@testing-library/react-native';

import { ExerciseLoadRow } from '@/features/diary/components/exercise-load-row';

describe('DIARY-16: registered load', () => {
  it('shows "Carga registrada: 40-45kg" and "3 séries"', async () => {
    await render(<ExerciseLoadRow category={null} name="Supino" load={{ kind: 'registered', text: '40-45kg', sets: 3 }} />);

    expect(screen.getByText('Supino')).toBeTruthy();
    expect(screen.getByText('Carga registrada: 40-45kg')).toBeTruthy();
    expect(screen.getByText('3 séries')).toBeTruthy();
  });

  it('omits the sets line when there are none', async () => {
    await render(<ExerciseLoadRow category={null} name="Supino" load={{ kind: 'registered', text: '85kg', sets: null }} />);

    expect(screen.getByText('Carga registrada: 85kg')).toBeTruthy();
    expect(screen.queryByText('séries', { exact: false })).toBeNull();
  });

  it('shows "Peso corporal" for an empty load', async () => {
    await render(<ExerciseLoadRow category={null} name="Barra" load={{ kind: 'registered', text: 'Peso corporal', sets: 4 }} />);

    expect(screen.getByText('Peso corporal')).toBeTruthy();
    expect(screen.queryByText('Sem carga registrada')).toBeNull();
  });
});

describe('DIARY-19: pending draft', () => {
  it('shows the draft load with the "Pendente de envio" badge and never "Sem carga registrada"', async () => {
    await render(<ExerciseLoadRow category={null} name="Supino" load={{ kind: 'pending', text: '42kg', sets: 3 }} />);

    expect(screen.getByText('42kg')).toBeTruthy();
    expect(screen.getByText('Pendente de envio')).toBeTruthy();
    expect(screen.queryByText('Sem carga registrada')).toBeNull();
    expect(screen.queryByText('Salvo no servidor')).toBeNull();
  });
});

describe('DIARY-17, DIARY-18, DIARY-24: no load', () => {
  it('shows only the name for none', async () => {
    await render(<ExerciseLoadRow category={null} name="Remada" load={{ kind: 'none' }} />);

    expect(screen.getByText('Remada')).toBeTruthy();
    expect(screen.queryByText(/carga/i)).toBeNull();
  });

  it('shows only the name when the load is unknown (the executions failed to load)', async () => {
    await render(<ExerciseLoadRow category={null} name="Remada" load={{ kind: 'unknown' }} />);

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

describe('DIARY-17: the muscle worked', () => {
  const show = (category: string | null) => render(<ExerciseLoadRow name="Remada" category={category} load={{ kind: 'none' }} />);

  it('says the muscle under the name', async () => {
    await show('Costas');

    expect(screen.getByText('Músculo trabalhado: Costas')).toBeTruthy();
  });

  it.each(['Alongamento', 'Condicionamento'])('a kind of exercise is not called a muscle (%s)', async (kind) => {
    await show(kind);

    expect(screen.getByText(`Tipo: ${kind}`)).toBeTruthy();
    expect(screen.queryByText(/Músculo/)).toBeNull();
  });

  it.each([null, '', '  '])('shows no line without a category (%p)', async (category) => {
    await show(category);

    expect(screen.queryByText(/Músculo|Tipo/)).toBeNull();
  });
});

describe('partial-finish: a skipped exercise (SHOW-03)', () => {
  it.each([
    ['pain', false, 'Não feito · Dor'],
    ['', false, 'Não feito'],
    ['equipment_busy', true, 'Não feito · Aparelho ocupado'],
  ])('reason "%s", pending %s: says it in words, with no load and no sets', async (reason, pending, label) => {
    await render(<ExerciseLoadRow name="Remada" category="Costas" load={{ kind: 'skipped', reason, pending }} />);

    expect(screen.getByText(label)).toBeTruthy();
    expect(screen.queryByText(/Carga|séries|Peso corporal/)).toBeNull();
    expect(screen.queryByText('Pendente de envio') !== null).toBe(pending);
  });
});
