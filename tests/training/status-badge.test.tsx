import fs from 'fs';
import path from 'path';

import { render, screen } from '@testing-library/react-native';

import { StatusBadge } from '@/features/training/components/status-badge';
import type { ExerciseStatus } from '@/features/training/domain/exercise-status';

const LABELS: [ExerciseStatus, string][] = [
  ['not_done', 'Não concluído'],
  ['pending', 'Pendente de envio'],
  ['sending', 'Enviando…'],
  ['saved', 'Salvo no servidor'],
  ['attention', 'Precisa de atenção'],
];

describe('TRAIN-27: StatusBadge shows the five states', () => {
  it.each(LABELS)('%s shows "%s"', async (status, label) => {
    await render(<StatusBadge status={status} />);

    expect(screen.getByText(label)).toBeTruthy();
  });

  it.each(LABELS)('%s exposes its label to screen readers', async (status, label) => {
    await render(<StatusBadge status={status} />);

    expect(screen.getByLabelText(label)).toBeTruthy();
  });

  it.each(LABELS.filter(([status]) => status !== 'saved'))('TRAIN-26: %s never says "Salvo no servidor"', async (status) => {
    await render(<StatusBadge status={status} />);

    expect(screen.queryByText('Salvo no servidor')).toBeNull();
  });

  it('TOG-14: a refused record keeps "Precisa de atenção" on the card', async () => {
    await render(<StatusBadge status="attention" concluded />);

    expect(screen.getByText('Precisa de atenção')).toBeTruthy();
    expect(screen.queryByText('Concluído')).toBeNull();
  });

  it('colors come only from the theme (no hexadecimal in the file)', () => {
    const source = fs.readFileSync(path.join(__dirname, '../../src/features/training/components/status-badge.tsx'), 'utf8');

    expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}/);
    expect(source).toContain('useTheme');
  });
});
