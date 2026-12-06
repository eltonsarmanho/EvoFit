import { render, screen } from '@testing-library/react-native';

import { SessionLoadList } from '@/features/diary/components/session-load-list';
import type { ProgressionExercise } from '@/features/diary/use-progression';

const exercises: ProgressionExercise[] = [
  {
    id: 1,
    name: 'Supino',
    entries: [
      { date: '2026-12-02', text: '40kg', variation: null },
      { date: '2026-12-09', text: '42,5kg', variation: '+2,5 kg' },
      { date: '2026-12-16', text: '40kg', variation: '−2,5 kg' },
      { date: '2026-12-23', text: '40kg', variation: 'igual' },
    ],
  },
  {
    id: 2,
    name: 'Barra',
    entries: [
      { date: '2026-12-02', text: 'Peso corporal', variation: null },
      { date: '2026-12-09', text: 'Peso corporal', variation: null },
    ],
  },
];

describe('DIARY-31: one line per session', () => {
  it('shows "dd/mm — carga" per session, exercises in the given order and sessions oldest first', async () => {
    await render(<SessionLoadList exercises={exercises} />);

    expect(screen.getByText('02/12 — 40kg')).toBeTruthy();
    expect(screen.getByText('09/12 — 42,5kg')).toBeTruthy();
    const texts = screen.getAllByText(/^\d\d\/\d\d — |^(Supino|Barra)$/).map((node) => node.props.children);
    expect(texts).toEqual([
      'Supino',
      '02/12 — 40kg',
      '09/12 — 42,5kg',
      '16/12 — 40kg',
      '23/12 — 40kg',
      'Barra',
      '02/12 — Peso corporal',
      '09/12 — Peso corporal',
    ]);
  });
});

describe('DIARY-32: variation', () => {
  it('shows "+2,5 kg", "−2,5 kg" and "igual" next to the session', async () => {
    await render(<SessionLoadList exercises={exercises} />);

    expect(screen.getByText('+2,5 kg')).toBeTruthy();
    expect(screen.getByText('−2,5 kg')).toBeTruthy();
    expect(screen.getByText('igual')).toBeTruthy();
  });

  it('bodyweight sessions show "Peso corporal" and no variation', async () => {
    await render(<SessionLoadList exercises={[exercises[1]]} />);

    expect(screen.getAllByText(/Peso corporal/)).toHaveLength(2);
    expect(screen.queryByText('igual')).toBeNull();
    expect(screen.queryByText(/kg$/)).toBeNull();
  });

  it('shows nothing for the first session', async () => {
    await render(<SessionLoadList exercises={[{ id: 1, name: 'Supino', entries: [exercises[0].entries[0]] }]} />);

    expect(screen.queryByText('igual')).toBeNull();
    expect(screen.queryByText(/^[+−]/)).toBeNull();
  });
});
