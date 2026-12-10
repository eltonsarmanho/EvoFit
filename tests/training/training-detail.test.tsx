import fs from 'fs';
import path from 'path';

import { render, screen } from '@testing-library/react-native';

import { TrainingDetail } from '@/features/training/components/training-detail';
import type { Cycle, CycleTraining } from '@/services/endpoints/diary';

const training: CycleTraining = {
  template_id: 5,
  name: 'Treino A',
  level: 2,
  frequency: '3x por semana',
  exercise_count: 3,
  scheduled_count: 2,
  scheduled_dates: [{ date: '2026-12-10', has_executions: false, completed: false }],
  exercises: [
    { exercise_name: 'Supino reto', category: 'Peito', planned_sets: 4, planned_reps: '10-12' },
    { exercise_name: 'Remada baixa', category: null, planned_sets: 1, planned_reps: '1' },
    { exercise_name: 'Prancha', category: '', planned_sets: null, planned_reps: null },
  ],
};
const cycle: Cycle = { cycle_id: 3, cycle_name: 'Ciclo Força', start_date: '2026-12-01', end_date: '2026-12-31', trainings: [training] };

const renderDetail = (t: CycleTraining = training) => render(<TrainingDetail cycle={cycle} training={t} />);

describe('TRAIN-53, SCHD-02: what the training is', () => {
  it('shows level, frequency and the cycle period; the name is the bar title', async () => {
    await renderDetail();

    expect(screen.queryByText('Treino A')).toBeNull(); // NAV-18: the route shows it in the native bar
    expect(screen.getByText('Nível 2')).toBeTruthy();
    expect(screen.getByText('3x por semana')).toBeTruthy();
    expect(screen.getByText('Ciclo Ciclo Força: 01/12/2026 a 31/12/2026')).toBeTruthy();
  });

  it('omits the frequency when null', async () => {
    await renderDetail({ ...training, frequency: null });

    expect(screen.queryByText('null')).toBeNull();
    expect(screen.queryByText('3x por semana')).toBeNull();
  });
});

describe('SCHD-01: nothing to schedule here', () => {
  it('has no day picker, no "Agendar", no "Executar agora", no dates and no removal', async () => {
    await renderDetail();

    expect(screen.queryByText('Agendar treino')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Agendar' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Executar agora' })).toBeNull();
    expect(screen.queryByText(/Agendado/)).toBeNull();
    expect(screen.queryByText(/Remover agendamento/)).toBeNull();
    // the training has a scheduled date, and none of it shows up as text
    expect(screen.queryByText(/Ver agendamentos/)).toBeNull();
    expect(screen.queryByText(/Executar agora/)).toBeNull();
    expect(screen.queryByText(/10\/12\/2026|2026-12-10/)).toBeNull();
    expect(screen.queryByText(/agendad/i)).toBeNull();
    expect(screen.queryByRole('radiogroup')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });
});

describe('SCHD-03, SCHD-05: the exercises', () => {
  it('lists name, muscle group, sets and repetitions in the order received', async () => {
    await renderDetail();

    expect(screen.getByText('Exercícios')).toBeTruthy();
    expect(screen.getAllByText(/^(Supino reto|Remada baixa|Prancha)$/).map((node) => node.props.children)).toEqual([
      'Supino reto',
      'Remada baixa',
      'Prancha',
    ]);
    expect(screen.getByText('Peito')).toBeTruthy();
    expect(screen.getByText('4 séries · 10-12 repetições')).toBeTruthy();
  });

  it('uses the singular forms and leaves out what the exercise does not have', async () => {
    await renderDetail();

    expect(screen.getByText('1 série · 1 repetição')).toBeTruthy();
    expect(screen.queryByText(/null|undefined|—/)).toBeNull();
    // Prancha has neither group nor plan: only its name
    expect(screen.getByLabelText('Prancha')).toBeTruthy();
  });

  it('reads each exercise as one phrase for the screen reader', async () => {
    await renderDetail();

    expect(screen.getByLabelText('Supino reto, Peito, 4 séries · 10-12 repetições')).toBeTruthy();
    expect(screen.getByLabelText('Remada baixa, 1 série · 1 repetição')).toBeTruthy();
  });

  it('says so when the training has no exercise', async () => {
    await renderDetail({ ...training, exercises: [] });

    expect(screen.getByText('Este treino ainda não tem exercícios.')).toBeTruthy();
  });
});

describe('SCHD-04: a server without the structure', () => {
  it('says it is available after the server update', async () => {
    await renderDetail({ ...training, exercises: undefined });

    expect(screen.getByText('Disponível depois da atualização do servidor.')).toBeTruthy();
  });
});

describe('SCHD-06: the free workout', () => {
  it('shows the hint instead of a list', async () => {
    await renderDetail({ ...training, free: true, level: 0, frequency: null, exercises: undefined });

    expect(screen.getByText('Você escolhe as atividades')).toBeTruthy();
    expect(screen.queryByText('Exercícios')).toBeNull();
    expect(screen.queryByText(/Disponível depois/)).toBeNull();
    expect(screen.queryByText('Nível 0')).toBeNull();
  });
});

it('colors come only from the theme (no hexadecimal in the file)', () => {
  const source = fs.readFileSync(path.join(__dirname, '../../src/features/training/components/training-detail.tsx'), 'utf8');

  expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  expect(source).toContain('useTheme');
});
