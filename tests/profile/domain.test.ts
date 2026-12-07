import {
  genderId,
  genderLabel,
  maskDate,
  passwordProblem,
  profileChanges,
  profileRows,
  toForm,
} from '@/features/profile/domain';
import type { Profile } from '@/services/endpoints/profile';

const profile: Profile = {
  name: 'Ana Lima',
  email: 'ana@example.com',
  birthdate: '1990-05-20',
  gender: 'FEMALE',
  height: 168,
  weight: 62.5,
  has_password: true,
};
const empty: Profile = { name: null, email: 'ana@example.com', birthdate: null, gender: null, height: null, weight: null };
const NOW = new Date(2026, 11, 7, 12);
const initial = toForm(profile);
const changes = (patch: Partial<typeof initial>) => profileChanges(initial, { ...initial, ...patch }, NOW);

describe('PROF-01: the listed data', () => {
  it('shows every field with its unit', () => {
    expect(profileRows(profile).map((row) => `${row.label}: ${row.value}`)).toEqual([
      'Nome: Ana Lima',
      'E-mail: ana@example.com',
      'Data de nascimento: 20/05/1990',
      'Sexo: Feminino',
      'Altura: 168,0 cm',
      'Peso: 62,5 kg',
    ]);
  });

  it('says "Não informado" for each empty field', () => {
    expect(profileRows(empty).filter((row) => row.value === 'Não informado').map((row) => row.label)).toEqual([
      'Nome',
      'Data de nascimento',
      'Sexo',
      'Altura',
      'Peso',
    ]);
  });

  it('reads both spellings of the gender and keeps an unknown one as received', () => {
    expect(['M', 'MALE', 'F', 'O', 'OTHER'].map(genderLabel)).toEqual(['Masculino', 'Masculino', 'Feminino', 'Outro', 'Outro']);
    expect(genderLabel('Não binário')).toBe('Não binário');
    expect(genderId('Não binário')).toBe('Não binário');
  });
});

describe('PROF-02: only the changed fields', () => {
  it('an untouched form sends nothing', () => {
    expect(changes({})).toEqual({ patch: {}, errors: {} });
  });

  it('sends a changed name trimmed and a date as ISO, a number with comma included', () => {
    expect(changes({ name: ' Ana ', birthdate: '31/01/1991', weight: '63,2' }).patch).toEqual({
      name: 'Ana',
      birthdate: '1991-01-31',
      weight: 63.2,
    });
  });

  it('sends an erased optional field as null', () => {
    expect(changes({ birthdate: '', gender: '', height: '', weight: '' }).patch).toEqual({
      birthdate: null,
      gender: null,
      height: null,
      weight: null,
    });
  });

  it('an odd stored value left as it was does not block another correction', () => {
    const odd = toForm({ ...profile, height: 1.68 });
    expect(profileChanges(odd, { ...odd, name: 'Bia' }, NOW)).toEqual({ patch: { name: 'Bia' }, errors: {} });
  });
});

describe('PROF-03: limits', () => {
  it.each([
    [{ name: '   ' }, 'name', 'Informe seu nome.'],
    [{ birthdate: '31/02/1990' }, 'birthdate', 'Informe uma data válida, como 31/12/1990.'],
    [{ birthdate: '1/1/1990' }, 'birthdate', 'Informe uma data válida, como 31/12/1990.'],
    [{ birthdate: '01/01/1899' }, 'birthdate', 'Informe uma data válida, como 31/12/1990.'],
    [{ birthdate: '08/12/2026' }, 'birthdate', 'A data não pode estar no futuro.'],
    [{ height: '49,9' }, 'height', 'A altura deve ficar entre 50 e 250 cm.'],
    [{ height: '251' }, 'height', 'A altura deve ficar entre 50 e 250 cm.'],
    [{ weight: '19' }, 'weight', 'O peso deve ficar entre 20 e 400 kg.'],
    [{ weight: '400,1' }, 'weight', 'O peso deve ficar entre 20 e 400 kg.'],
    [{ weight: 'abc' }, 'weight', 'O peso deve ficar entre 20 e 400 kg.'],
  ] as const)('refuses %j', (patch, field, message) => {
    expect(changes(patch)).toEqual({ patch: {}, errors: { [field]: message } });
  });

  it('accepts the bounds and today', () => {
    expect(changes({ height: '50', weight: '400', birthdate: '07/12/2026' }).errors).toEqual({});
    expect(changes({ height: '250', weight: '20' }).errors).toEqual({});
  });

  it('writes the slashes of the date while typing', () => {
    expect(['2', '201', '20051990', '20/05/19900'].map(maskDate)).toEqual(['2', '20/1', '20/05/1990', '20/05/1990']);
  });
});

describe('PROF-09: the new password', () => {
  it.each([
    ['antiga123', 'curta12', 'curta12', 'A nova senha precisa de pelo menos 8 caracteres.'],
    ['antiga123', 'nova12345', 'nova12346', 'As senhas novas não são iguais.'],
    ['antiga123', 'antiga123', 'antiga123', 'A nova senha precisa ser diferente da atual.'],
    ['antiga123', 'a'.repeat(73), 'a'.repeat(73), 'A nova senha é longa demais. Use uma mais curta.'],
    ['antiga123', 'ç'.repeat(37), 'ç'.repeat(37), 'A nova senha é longa demais. Use uma mais curta.'],
  ])('refuses %s -> %s', (current, next, repeat, message) => {
    expect(passwordProblem(current, next, repeat)).toBe(message);
  });

  it('counts an emoji as one character, as the server does', () => {
    const short = '😀'.repeat(4);
    expect(passwordProblem('antiga123', short, short)).toBe('A nova senha precisa de pelo menos 8 caracteres.');
    const enough = '😀'.repeat(8);
    expect(passwordProblem('antiga123', enough, enough)).toBeNull();
  });

  it('accepts 8 characters and 72 bytes', () => {
    expect(passwordProblem('antiga123', 'nova1234', 'nova1234')).toBeNull();
    expect(passwordProblem('antiga123', 'ç'.repeat(36), 'ç'.repeat(36))).toBeNull();
  });
});
