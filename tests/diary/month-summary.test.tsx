import { render, screen } from '@testing-library/react-native';

import { MonthSummary } from '@/features/diary/components/month-summary';
import type { CalendarDay } from '@/services/endpoints/diary';

const day = (date: string, intensity_zone?: string): CalendarDay => ({ date, intensity_zone });

describe('DIARY-10, UXS-21: what the month has', () => {
  it('says in one line how many were concluded, scheduled and recorded', async () => {
    await render(<MonthSummary summary={{ total_days_scheduled: 12, total_activities: 5 }} done={7} days={[]} />);

    expect(screen.getByText('7 concluídos · 12 agendados · 5 atividades')).toBeTruthy();
  });

  it('uses the singular and shows zeros as numbers', async () => {
    await render(<MonthSummary summary={{ total_days_scheduled: 1, total_activities: 0 }} done={1} days={[]} />);

    expect(screen.getByText('1 concluído · 1 agendado · 0 atividades')).toBeTruthy();
  });

  it('says nothing about conclusions when they are unknown', async () => {
    await render(<MonthSummary summary={{ total_days_scheduled: 2, total_activities: 1 }} done={null} days={[]} />);

    expect(screen.getByText('2 agendados · 1 atividade')).toBeTruthy();
    expect(screen.queryByText(/concluído/)).toBeNull();
  });

  it('never shows total_workouts_logged nor completion_rate even when they are present', async () => {
    const summary = { total_days_scheduled: 12, total_activities: 5, total_workouts_logged: 777, completion_rate: 0.8123 };
    await render(<MonthSummary summary={summary} done={null} days={[]} />);

    expect(screen.queryByText(/777/)).toBeNull();
    expect(screen.queryByText(/0[.,]8/)).toBeNull();
    expect(screen.queryByText(/80|81/)).toBeNull();
  });

  it('writes in words only the zones the month has, lightest first', async () => {
    const days = [day('2026-12-02', 'Zona 4'), day('2026-12-03', 'Sem FC'), day('2026-12-04', 'Zona 2'), day('2026-12-05', 'Zona 4'), day('2026-12-06')];
    await render(<MonthSummary summary={undefined} done={null} days={days} />);

    expect(screen.getByText('Esforço:')).toBeTruthy();
    const words = screen.getAllByText(/^(leve|forte|moderada|muito leve|máxima|repouso|sem frequência cardíaca)$/);
    expect(words.map((node) => node.props.children)).toEqual(['leve', 'forte', 'sem frequência cardíaca']);
  });

  it('renders nothing without a summary and without zones', async () => {
    await render(<MonthSummary summary={undefined} done={null} days={[]} />);

    expect(screen.queryByText(/·|Esforço/)).toBeNull();
  });
});
