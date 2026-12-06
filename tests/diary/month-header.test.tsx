import { fireEvent, render, screen } from '@testing-library/react-native';

import { MonthHeader } from '@/features/diary/components/month-header';
import { shiftMonth } from '@/features/diary/domain/calendar';

const today = { year: 2026, month: 12 };

const prev = () => screen.getByRole('button', { name: 'Mês anterior' });
const next = () => screen.getByRole('button', { name: 'Próximo mês' });

describe('DIARY-02: month and buttons', () => {
  it('shows the month and year in full and both buttons', async () => {
    await render(<MonthHeader view={today} today={today} onShift={jest.fn()} />);

    expect(screen.getByText('Dezembro de 2026')).toBeTruthy();
    expect(prev()).toBeTruthy();
    expect(next()).toBeTruthy();
  });

  it('calls onShift(-1) and onShift(1) inside the window', async () => {
    const onShift = jest.fn();
    await render(<MonthHeader view={today} today={today} onShift={onShift} />);

    await fireEvent.press(prev());
    await fireEvent.press(next());

    expect(onShift).toHaveBeenNthCalledWith(1, -1);
    expect(onShift).toHaveBeenNthCalledWith(2, 1);
  });
});

describe('DIARY-03: limits', () => {
  it('disables "Mês anterior" at the 24th month before and keeps "Próximo mês" enabled', async () => {
    const onShift = jest.fn();
    await render(<MonthHeader view={shiftMonth(today, -24)} today={today} onShift={onShift} />);

    expect(prev().props.accessibilityState).toEqual(expect.objectContaining({ disabled: true }));
    expect(next().props.accessibilityState).toEqual(expect.objectContaining({ disabled: false }));
    await fireEvent.press(prev());
    expect(onShift).not.toHaveBeenCalled();
  });

  it('enables "Mês anterior" at the 23rd month before', async () => {
    await render(<MonthHeader view={shiftMonth(today, -23)} today={today} onShift={jest.fn()} />);

    expect(prev().props.accessibilityState).toEqual(expect.objectContaining({ disabled: false }));
  });

  it('disables "Próximo mês" at the 12th month after and keeps "Mês anterior" enabled', async () => {
    const onShift = jest.fn();
    await render(<MonthHeader view={shiftMonth(today, 12)} today={today} onShift={onShift} />);

    expect(next().props.accessibilityState).toEqual(expect.objectContaining({ disabled: true }));
    expect(prev().props.accessibilityState).toEqual(expect.objectContaining({ disabled: false }));
    await fireEvent.press(next());
    expect(onShift).not.toHaveBeenCalled();
  });

  it('enables "Próximo mês" at the 11th month after', async () => {
    await render(<MonthHeader view={shiftMonth(today, 11)} today={today} onShift={jest.fn()} />);

    expect(next().props.accessibilityState).toEqual(expect.objectContaining({ disabled: false }));
  });
});
