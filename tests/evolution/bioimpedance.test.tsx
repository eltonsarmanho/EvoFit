import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { MeasurementForm } from '@/features/evolution/components/measurement-form';
import { editInitial, evaluateEdit, validateMeasurement } from '@/features/evolution/domain/body';
import { createMeasurement, updateMeasurement, type Measurement } from '@/services/endpoints/body-composition';
import { apiClient } from '@/services/api/client';

const mockRegister = jest.fn();
jest.mock('@/features/evolution/use-create-measurement', () => ({
  ...jest.requireActual('@/features/evolution/use-create-measurement'),
  useCreateMeasurement: () => ({ register: mockRegister, pending: false }),
}));
jest.mock('@/features/training/connectivity', () => ({ useIsOnline: () => true, isOnline: () => true }));
jest.mock('expo-secure-store', () => jest.requireActual('../support/fake-secure-store'));

const LABELS = [
  'Massa de gordura (kg)',
  'Gordura visceral (nível)',
  'Metabolismo de repouso (kcal)',
  'Músculo esquelético (%)',
  'Massa muscular esquelética (kg)',
  'IMC (kg/m²)',
  'Massa livre de gordura (kg)',
  'Massa óssea (kg)',
  'Água corporal (%)',
];
const TODAY = '2026-12-14';
/** The CSV of the scale, as typed with a decimal comma. */
const typed = {
  date: '2026-12-13',
  weight: '84,1',
  bodyFat: '21,4',
  waist: '',
  fatMass: '17,9',
  visceralFat: '8',
  metabolism: '1802',
  skeletalPercent: '37,7',
  skeletalMass: '31,7',
  bmi: '28,1',
  fatFreeMass: '66,1',
  boneMass: '4,0',
  water: '57,1',
};
const sent = {
  measurement_date: '2026-12-13',
  weight: 84.1,
  body_fat_percentage: 21.4,
  fat_mass: 17.9,
  visceral_fat: 8,
  resting_metabolism_kcal: 1802,
  skeletal_muscle_percentage: 37.7,
  skeletal_muscle_mass: 31.7,
  bmi: 28.1,
  fat_free_mass: 66.1,
  bone_mass: 4,
  body_water_percentage: 57.1,
};
const stored: Measurement = { id: 9, ...sent };
const toggle = () => screen.getByRole('button', { name: 'Bioimpedância (opcional)' });
const press = (name: string) => act(async () => void fireEvent.press(screen.getByRole('button', { name })));

beforeEach(() => mockRegister.mockReset().mockResolvedValue({ ok: true, message: 'ok' }));

async function open() {
  await render(<MeasurementForm onRegistered={jest.fn()} onCancel={jest.fn()} />);
  await press('Outra data, gordura, cintura e bioimpedância');
}

it('starts closed and opens with the nine fields (BIOA-01, BIOA-02)', async () => {
  await open();

  expect(toggle().props.accessibilityState.expanded).toBe(false);
  for (const label of LABELS) expect(screen.queryByLabelText(label)).toBeNull();
  await press('Bioimpedância (opcional)');
  for (const label of LABELS) expect(screen.getByLabelText(label)).toBeTruthy();
});

it('sends every value of the scale (BIOA-03, BIOA-04)', () => {
  expect(validateMeasurement(typed, TODAY)).toEqual({ errors: {}, payload: sent });
});

it('the request carries the new fields, on create and on edit (BIOA-04)', async () => {
  const post = jest.spyOn(apiClient, 'post').mockResolvedValue({ data: null });
  const put = jest.spyOn(apiClient, 'put').mockResolvedValue({ data: null });

  await createMeasurement(sent);
  await updateMeasurement(9, { visceral_fat: 7, body_water_percentage: null, bmi: 27 });

  expect(post.mock.calls[0][1]).toEqual(sent);
  expect(put.mock.calls[0][1]).toEqual({ visceral_fat: 7, body_water_percentage: null, bmi: 27 });
});

it.each([
  ['visceralFat', '61', 'O valor deve ficar entre 0 e 60.'],
  ['metabolism', '10001', 'O valor deve ficar entre 0 e 10000.'],
  ['water', 'x', 'Valor inválido.'],
])('refuses %s = %s (BIOA-03)', (field, value, message) => {
  expect(validateMeasurement({ ...typed, [field]: value }, TODAY)).toEqual({ errors: { [field]: message }, payload: null });
});

it('opens the closed section to show its error (BIOA-03)', async () => {
  await open();
  await fireEvent.changeText(screen.getByLabelText('Peso (kg)'), '84');
  await press('Bioimpedância (opcional)');
  await fireEvent.changeText(screen.getByLabelText('Gordura visceral (nível)'), '99');
  await press('Bioimpedância (opcional)');

  await press('Salvar 84 kg');

  expect(toggle().props.accessibilityState.expanded).toBe(true);
  expect(screen.getByText('O valor deve ficar entre 0 e 60.')).toBeTruthy();
  expect(mockRegister).not.toHaveBeenCalled();
});

describe('editing (BIOA-04, BIOA-05)', () => {
  const edit = (change: object) => evaluateEdit(stored, { ...editInitial(stored), ...change }, TODAY).patch;

  it('shows what is stored and sends nothing untouched', () => {
    expect(editInitial(stored)).toMatchObject({ visceralFat: '8', water: '57,1', bmi: '28,1' });
    expect(edit({})).toBeNull();
  });

  it('sends only what changed, and null for an emptied field', () => {
    expect(edit({ visceralFat: '7', water: '' })).toEqual({ visceral_fat: 7, body_water_percentage: null });
  });

  it('a changed weight with the BMI untouched asks for a new BMI', () => {
    expect(edit({ weight: '83' })).toEqual({ weight: 83, bmi: null });
  });

  it('a typed BMI goes as typed, with or without a new weight', () => {
    expect(edit({ weight: '83', bmi: '27,7' })).toEqual({ weight: 83, bmi: 27.7 });
    expect(edit({ bmi: '27,7' })).toEqual({ bmi: 27.7 });
  });

  it('a field filled where there was none counts as a change', () => {
    const sparse: Measurement = { id: 1, measurement_date: '2026-12-13', weight: 84.1 };
    const result = evaluateEdit(sparse, { ...editInitial(sparse), water: '55' }, TODAY);
    expect(result).toMatchObject({ patch: { body_water_percentage: 55 }, changed: true });
  });
});
