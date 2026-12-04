import { loginFormSchema } from '@/features/auth/login-schema';

function failedFields(input: unknown): string[] {
  const result = loginFormSchema.safeParse(input);
  if (result.success) return [];
  return [...new Set(result.error.issues.map((issue) => String(issue.path[0])))];
}

describe('loginFormSchema (AUTH-03, AUTH-04)', () => {
  it('trims the e-mail and returns the password exactly as typed', () => {
    const result = loginFormSchema.parse({ email: '  a@b.com  ', password: ' pw  with spaces ' });
    expect(result).toEqual({ email: 'a@b.com', password: ' pw  with spaces ' });
  });

  it.each([
    ['empty', ''],
    ['only spaces', '    '],
    ['without @', 'ana.example.com'],
    ['without a domain', 'ana@'],
    ['without a local part', '@example.com'],
  ])('rejects an e-mail that is %s, on the email field only', (_label, email) => {
    expect(failedFields({ email, password: 'x' })).toEqual(['email']);
  });

  it('rejects an empty password, on the password field only', () => {
    expect(failedFields({ email: 'a@b.com', password: '' })).toEqual(['password']);
  });

  it('accepts a password made only of spaces (only empty is invalid) and keeps it', () => {
    const result = loginFormSchema.parse({ email: 'a@b.com', password: '   ' });
    expect(result.password).toBe('   ');
  });

  it('reports both fields together when both are invalid', () => {
    expect(failedFields({ email: '', password: '' }).sort()).toEqual(['email', 'password']);
  });
});
