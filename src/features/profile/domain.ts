import { formatNumber } from '@/features/evolution/domain/format';
import { formatBrDate, localIsoDate } from '@/features/training/domain/dates';
import type { Profile, ProfilePatch } from '@/services/endpoints/profile';

export const PROFILE_COPY = {
  notInformed: 'Não informado',
  needsInternet: 'Precisa de internet.',
  loadFailed: 'Não foi possível carregar o perfil.',
  saved: 'Dados salvos.',
  saveFailed: 'Não foi possível salvar. Tente de novo.',
  offline: 'Sem conexão. Para salvar ou sincronizar, conecte-se à internet.',
} as const;

/** The website's current form stores `M`, `F` and `O`; older records hold the long words. */
export const GENDERS = [
  { id: 'M', label: 'Masculino' },
  { id: 'F', label: 'Feminino' },
  { id: 'O', label: 'Outro' },
] as const;

const LONG_GENDERS: Record<string, string> = { MALE: 'M', FEMALE: 'F', OTHER: 'O' };

/** The option the value stands for; an unknown text stays as it is. */
export function genderId(value: string | null): string {
  return value ? (LONG_GENDERS[value] ?? value) : '';
}

export function genderLabel(value: string | null): string {
  const id = genderId(value);
  if (!id) return PROFILE_COPY.notInformed;
  return GENDERS.find((gender) => gender.id === id)?.label ?? id;
}

/** What the card of the Perfil shows: initials, name, e-mail and the two measures with their units (UXS-34). */
export function profileCard(profile: Profile): { initials: string; name: string; email: string; measures: string } {
  const words = (profile.name ?? '').trim().split(/\s+/).filter(Boolean);
  const letters = words.length ? [words[0], ...(words.length > 1 ? [words[words.length - 1]] : [])] : [profile.email];
  const measures = [
    profile.height !== null && `${formatNumber(profile.height, Number.isInteger(profile.height) ? 0 : 1)} cm`,
    profile.weight !== null && `${formatNumber(profile.weight)} kg`,
  ].filter(Boolean);
  return {
    initials: letters.map((word) => word.charAt(0).toUpperCase()).join(''),
    name: profile.name || PROFILE_COPY.notInformed,
    email: profile.email,
    measures: measures.join(' · ') || 'Altura e peso não informados',
  };
}

export type ProfileForm = { name: string; birthdate: string; gender: string; height: string; weight: string };
export type ProfileErrors = Partial<Record<keyof ProfileForm, string>>;

const numberText = (value: number | null) => (value === null ? '' : String(value).replace('.', ','));

export function toForm(profile: Profile): ProfileForm {
  return {
    name: profile.name ?? '',
    birthdate: profile.birthdate ? formatBrDate(profile.birthdate) : '',
    gender: genderId(profile.gender),
    height: numberText(profile.height),
    weight: numberText(profile.weight),
  };
}

/** Writes the slashes while typing: the number pad has none. */
export function maskDate(text: string): string {
  const digits = text.replace(/\D/g, '').slice(0, 8);
  return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)].filter(Boolean).join('/');
}

const DATE_INVALID = 'Informe uma data válida, como 31/12/1990.';

function parseDate(text: string, now: Date): { value: string } | { error: string } {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text);
  if (!match) return { error: DATE_INVALID };
  const [, day, month, year] = match;
  const date = new Date(Number(year), Number(month) - 1, Number(day));
  const iso = `${year}-${month}-${day}`;
  if (Number(year) < 1900 || localIsoDate(date) !== iso) return { error: DATE_INVALID };
  return iso > localIsoDate(now) ? { error: 'A data não pode estar no futuro.' } : { value: iso };
}

function parseRange(text: string, min: number, max: number): number | null {
  const normalized = text.replace(',', '.');
  const value = /^\d+(\.\d+)?$/.test(normalized) ? Number(normalized) : Number.NaN;
  return value >= min && value <= max ? value : null;
}

/**
 * The changed fields, validated (PROF-02, PROF-03). A field left as it was is neither sent nor checked, so an
 * odd stored value never blocks the correction of another one.
 */
export function profileChanges(
  initial: ProfileForm,
  form: ProfileForm,
  now: Date,
): { patch: ProfilePatch; errors: ProfileErrors } {
  const patch: ProfilePatch = {};
  const errors: ProfileErrors = {};
  const changed = (key: keyof ProfileForm) => form[key].trim() !== initial[key].trim();

  if (changed('name')) {
    if (form.name.trim()) patch.name = form.name.trim();
    else errors.name = 'Informe seu nome.';
  }
  if (changed('birthdate')) {
    const text = form.birthdate.trim();
    const parsed = text ? parseDate(text, now) : null;
    if (parsed === null) patch.birthdate = null;
    else if ('value' in parsed) patch.birthdate = parsed.value;
    else errors.birthdate = parsed.error;
  }
  if (changed('gender')) patch.gender = form.gender || null;

  const numbers = [
    { key: 'height', min: 50, max: 250, error: 'A altura deve ficar entre 50 e 250 cm.' },
    { key: 'weight', min: 20, max: 400, error: 'O peso deve ficar entre 20 e 400 kg.' },
  ] as const;
  for (const { key, min, max, error } of numbers) {
    if (!changed(key)) continue;
    const text = form[key].trim();
    const value = text ? parseRange(text, min, max) : null;
    if (text && value === null) errors[key] = error;
    else patch[key] = value;
  }
  return { patch, errors };
}

export const PASSWORD_COPY = {
  changed: 'Senha alterada.',
  wrongCurrent: 'Senha atual incorreta.',
  unconfirmed: 'Não foi possível confirmar a troca. Se a senha atual for recusada, a nova já está valendo.',
  failed: 'Não foi possível alterar a senha. Tente de novo.',
} as const;

const MIN_PASSWORD = 8;
/** The app login refuses a longer password, so creating one would lock the student out. */
const MAX_PASSWORD_BYTES = 72;

function utf8Bytes(text: string): number {
  let bytes = 0;
  for (const char of text) {
    const code = char.codePointAt(0) ?? 0;
    bytes += code < 0x80 ? 1 : code < 0x800 ? 2 : code < 0x10000 ? 3 : 4;
  }
  return bytes;
}

/** Why the new password cannot be sent, or `null` (PROF-09). */
export function passwordProblem(current: string, next: string, repeat: string): string | null {
  // Counted in characters, as the server does: an emoji is one, not two.
  if ([...next].length < MIN_PASSWORD) return 'A nova senha precisa de pelo menos 8 caracteres.';
  if (utf8Bytes(next) > MAX_PASSWORD_BYTES) return 'A nova senha é longa demais. Use uma mais curta.';
  if (next !== repeat) return 'As senhas novas não são iguais.';
  return next === current ? 'A nova senha precisa ser diferente da atual.' : null;
}

export const DELETE_COPY = {
  explanation:
    'São apagados a sua conta, o perfil, os treinos, cargas, medidas, lesões, atividades e a conexão com o relógio. A exclusão não pode ser desfeita. Ficam só os registros descritos na política de privacidade.',
  confirmTitle: 'Excluir a conta?',
  confirmDetail: 'Todo o seu histórico será apagado agora. Não dá para desfazer.',
  done: 'Conta excluída',
  doneDetail: 'A sua conta e os seus dados foram apagados.',
  wrongPassword: 'Senha incorreta.',
  tooMany: 'Muitas tentativas. Espere um minuto e tente de novo.',
  unconfirmed: 'Não foi possível confirmar a exclusão. Saia e tente entrar para conferir.',
  failed: 'Não foi possível excluir a conta. Tente de novo.',
} as const;

/** The public page of the server the app talks to: the API lives under `/api` (local) or `/api/backend` (published). */
export function privacyUrl(apiUrl: string): string {
  return `${apiUrl.replace(/\/api(\/backend)?$/, '')}/privacidade`;
}
