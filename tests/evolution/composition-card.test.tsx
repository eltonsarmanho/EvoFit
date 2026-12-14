import { fireEvent, render, screen } from '@testing-library/react-native';
import * as WebBrowser from 'expo-web-browser';

import { COMPOSITION_COPY, CompositionCard } from '@/features/evolution/components/composition-card';
import { SOURCES } from '@/features/evolution/domain/composition';
import type { Measurement } from '@/services/endpoints/body-composition';
import type { Profile } from '@/services/endpoints/profile';

jest.mock('expo-web-browser', () => ({ openBrowserAsync: jest.fn() }));

const full: Measurement = {
  id: 1,
  measurement_date: '2026-12-14',
  weight: 81.9,
  body_fat_percentage: 19.6,
  fat_mass: 16,
  skeletal_muscle_percentage: 39.9,
  skeletal_muscle_mass: 32.6,
  visceral_fat: 6,
  resting_metabolism_kcal: 1808,
  bmi: 27.4,
  fat_free_mass: 65.8,
  bone_mass: 3.9,
  body_water_percentage: 58.7,
};
const man: Profile = {
  name: 'Aluno',
  email: 'aluno@exemplo.com',
  birthdate: '1990-05-10',
  gender: 'M',
  height: 173,
  weight: 81.9,
};

const card = (measurement: Measurement = full, profile: Profile | undefined = man) =>
  render(<CompositionCard measurement={measurement} profile={profile} />);

describe('CompositionCard', () => {
  it('shows the date, the fat view with its bands and the other values with units', async () => {
    await card();

    expect(screen.getByText('Medição de 14/12/2026, 81,9 kg')).toBeTruthy();
    expect(
      screen.getByLabelText('Gordura corporal, 19,6%, 16,0 kg de gordura, Normal, faixa normal: 8,0% a 19,9%'),
    ).toBeTruthy();
    expect(screen.getByLabelText('Gordura visceral, Nível 6, Normal, faixa normal: até o nível 9')).toBeTruthy();
    expect(screen.getByText('27,4 kg/m² · Sobrepeso')).toBeTruthy();
    expect(screen.getByText('1.808 kcal')).toBeTruthy();
    expect(screen.getByText('29,4 kg')).toBeTruthy();
    expect(screen.getByLabelText('Figura do corpo: gordura corporal 19,6%, gordura visceral nível 6.')).toBeTruthy();
    expect(screen.getByTestId('visceral', { includeHiddenElements: true })).toBeTruthy();
  });

  it('changes to the muscle and water views', async () => {
    await card();

    await fireEvent.press(screen.getByRole('tab', { name: 'Músculo' }));
    expect(
      screen.getByLabelText('Músculo esquelético, 39,9%, 32,6 kg de músculo, Alto, faixa normal: 33,3% a 39,3%'),
    ).toBeTruthy();

    await fireEvent.press(screen.getByRole('tab', { name: 'Água' }));
    expect(screen.getByLabelText(`Água corporal, 58,7%, ${COMPOSITION_COPY.noRange}`)).toBeTruthy();
    expect(screen.getByTestId('water', { includeHiddenElements: true })).toBeTruthy();
  });

  it('has no selector and no invented number with body fat alone', async () => {
    await card({ id: 2, measurement_date: '2026-12-14', weight: 70, body_fat_percentage: 30 }, { ...man, gender: 'F' });

    expect(screen.queryByRole('tab')).toBeNull();
    expect(screen.getByLabelText('Gordura corporal, 30,0%, Normal, faixa normal: 21,0% a 32,9%')).toBeTruthy();
    expect(screen.queryByText('Do que é feito o seu peso')).toBeNull();
    expect(screen.queryByText('Outros valores')).toBeNull();
    expect(screen.queryByTestId('visceral', { includeHiddenElements: true })).toBeNull();
    expect(screen.queryByText(/gordura visceral/)).toBeNull();
  });

  it.each([
    ['no sex', { ...man, gender: null }, COMPOSITION_COPY.missingProfile],
    ['no birth date', { ...man, birthdate: null }, COMPOSITION_COPY.missingProfile],
    ['another sex', { ...man, gender: 'O' }, COMPOSITION_COPY.otherSex],
    ['a child', { ...man, birthdate: '2012-01-01' }, COMPOSITION_COPY.outOfAge],
  ])('shows the number without a band and says why: %s', async (_, profile, note) => {
    await card(full, profile);

    expect(screen.getByLabelText('Gordura corporal, 19,6%, 16,0 kg de gordura')).toBeTruthy();
    expect(screen.getByText(note)).toBeTruthy();
  });

  it('names a mass without its share and claims no width it cannot draw', async () => {
    await card({ id: 3, measurement_date: '2026-12-14', weight: null, skeletal_muscle_mass: 32.6 });

    expect(screen.getByLabelText('Figura do corpo: músculo esquelético 32,6 kg.')).toBeTruthy();
    expect(screen.getByText('As formas destacadas são os músculos.')).toBeTruthy();
  });

  it('tells the student to see a doctor (BFIG-07)', async () => {
    await card();
    expect(screen.getByText(/Consulte um médico/)).toBeTruthy();
  });

  it('asks nothing while the profile is not known', async () => {
    await render(<CompositionCard measurement={full} profile={undefined} />);

    expect(screen.queryByText(COMPOSITION_COPY.missingProfile)).toBeNull();
    expect(screen.getByLabelText('Gordura corporal, 19,6%, 16,0 kg de gordura')).toBeTruthy();
  });

  it('says it is an illustration and opens each source', async () => {
    await card();

    expect(screen.getByText(COMPOSITION_COPY.disclaimer)).toBeTruthy();
    expect(screen.queryByRole('link')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Como ler: composição corporal' }));
    for (const source of SOURCES) {
      await fireEvent.press(screen.getByRole('link', { name: source.label }));
      expect(WebBrowser.openBrowserAsync).toHaveBeenLastCalledWith(source.url);
    }
  });
});
