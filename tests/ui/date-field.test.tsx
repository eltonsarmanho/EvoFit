import { fireEvent, render, screen } from '@testing-library/react-native';
import { Platform } from 'react-native';

import { DateField } from '@/components/ui/date-field';
import { localIsoDate } from '@/features/training/domain/dates';

const onChange = jest.fn();
const field = (value = '2026-12-01', error?: string) =>
  render(<DateField label="Data da medição" value={value} onChange={onChange} error={error} />);
const picker = () => screen.getByTestId('date-picker');
const system = Platform.OS;
const on = (os: 'ios' | 'android') => Object.defineProperty(Platform, 'OS', { configurable: true, get: () => os });

beforeEach(() => onChange.mockReset());
afterEach(() => on(system as 'ios'));

it('iOS shows the compact native control on the value, up to today', async () => {
  on('ios');
  await field();

  expect(picker().props.display).toBe('compact');
  expect(localIsoDate(picker().props.value)).toBe('2026-12-01');
  expect(localIsoDate(picker().props.maximumDate)).toBe(localIsoDate(new Date()));
  await fireEvent(picker(), 'valueChange', {}, new Date(2026, 10, 30, 12));
  expect(onChange).toHaveBeenCalledWith('2026-11-30');
});

it('Android shows the date and opens the calendar dialog, which closes after the choice', async () => {
  on('android');
  await field();
  expect(screen.queryByTestId('date-picker')).toBeNull();

  await fireEvent.press(screen.getByRole('button', { name: 'Data da medição: 01/12/2026' }));
  expect(picker().props.presentation).toBe('dialog');
  expect(localIsoDate(picker().props.maximumDate)).toBe(localIsoDate(new Date()));
  await fireEvent(picker(), 'valueChange', {}, new Date(2026, 10, 30, 12));

  expect(onChange).toHaveBeenCalledWith('2026-11-30');
  expect(screen.queryByTestId('date-picker')).toBeNull();
});

it('Android keeps the date when the dialog is dismissed', async () => {
  on('android');
  await field();
  await fireEvent.press(screen.getByRole('button', { name: /^Data da medição/ }));

  await fireEvent(picker(), 'dismiss');

  expect(onChange).not.toHaveBeenCalled();
  expect(screen.queryByTestId('date-picker')).toBeNull();
});

it('shows the error under the field', async () => {
  await field('2026-12-01', 'A data não pode ser futura.');

  expect(screen.getByText('A data não pode ser futura.')).toBeTruthy();
});
