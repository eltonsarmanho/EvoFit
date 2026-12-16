import * as fs from 'fs';
import * as path from 'path';

import {
  formatRateLimit,
  formatResendWait,
  messageForOutcome,
  messages,
  resetMessages,
  type LoginFailureReason,
} from '@/features/auth/messages';

describe('fixed texts (AUTH-07, 09, 10, 11, 13, 38, 44, 45, 48)', () => {
  it.each([
    ['invalidCredentials', 'E-mail ou senha incorretos.'],
    ['invalidEmail', 'Informe um e-mail válido.'],
    ['passwordRequired', 'Informe a senha.'],
    ['unavailable', 'Login indisponível no momento. Tente novamente mais tarde.'],
    ['network', 'Sem conexão com o servidor. Verifique sua internet e tente novamente.'],
    ['generic', 'Não foi possível entrar. Tente novamente.'],
    ['trainer', 'Esta conta é de treinador. Use a versão web do EvoFit.'],
    ['sessionExpired', 'Sua sessão expirou. Entre novamente.'],
    ['forgotPassword', 'Esqueceu a senha? Crie uma nova no site do EvoFit, em "Esqueceu a senha?".'],
    ['forgotLink', 'Esqueci minha senha'],
  ] as const)('%s is exactly the spec text', (key, text) => {
    expect(messages[key]).toBe(text);
  });
});

describe('formatRateLimit (AUTH-08)', () => {
  it.each([
    [61, 'Muitas tentativas. Tente novamente em 1:01.'],
    [60, 'Muitas tentativas. Tente novamente em 1:00.'],
    [59, 'Muitas tentativas. Tente novamente em 0:59.'],
    [5, 'Muitas tentativas. Tente novamente em 0:05.'],
    [0, 'Muitas tentativas. Tente novamente em 0:00.'],
    [880, 'Muitas tentativas. Tente novamente em 14:40.'],
    [3600, 'Muitas tentativas. Tente novamente em 60:00.'],
  ])('%i seconds reads "%s"', (seconds, text) => {
    expect(formatRateLimit(seconds)).toBe(text);
  });
});

describe('messageForOutcome (AUTH-07..13, AUTH-48)', () => {
  const cases: [LoginFailureReason, string][] = [
    ['invalid_credentials', 'E-mail ou senha incorretos.'],
    ['invalid_email', 'Informe um e-mail válido.'],
    ['unavailable', 'Login indisponível no momento. Tente novamente mais tarde.'],
    ['network', 'Sem conexão com o servidor. Verifique sua internet e tente novamente.'],
    ['trainer', 'Esta conta é de treinador. Use a versão web do EvoFit.'],
    ['generic', 'Não foi possível entrar. Tente novamente.'],
  ];

  it.each(cases)('maps %s to its fixed text', (reason, text) => {
    expect(messageForOutcome({ reason })).toBe(text);
  });

  it('maps rate_limited to the m:ss text of its retryAfter', () => {
    expect(messageForOutcome({ reason: 'rate_limited', retryAfter: 90 })).toBe('Muitas tentativas. Tente novamente em 1:30.');
  });

  it('uses 60 s when rate_limited carries no retryAfter', () => {
    expect(messageForOutcome({ reason: 'rate_limited' })).toBe('Muitas tentativas. Tente novamente em 1:00.');
  });

  it('covers every LoginFailureReason (compile-time exhaustive, one text each)', () => {
    const all: Record<LoginFailureReason, true> = {
      invalid_credentials: true,
      invalid_email: true,
      rate_limited: true,
      unavailable: true,
      network: true,
      trainer: true,
      generic: true,
    };
    const texts = (Object.keys(all) as LoginFailureReason[]).map((reason) => messageForOutcome({ reason, retryAfter: 60 }));
    expect(new Set(texts).size).toBe(7);
  });

  it('never echoes a server detail or exception message that rides along on the outcome (AUTH-12)', () => {
    const polluted = { reason: 'generic', detail: 'DETALHE-DO-SERVIDOR', message: 'segredo' } as unknown as { reason: LoginFailureReason };
    expect(messageForOutcome(polluted)).toBe('Não foi possível entrar. Tente novamente.');
    expect(messageForOutcome({ ...polluted, reason: 'rate_limited' })).not.toMatch(/DETALHE|segredo/);
  });
});

describe('module boundaries', () => {
  it('declares LoginFailureReason itself and does not import from login-flow', () => {
    const source = fs.readFileSync(path.join(__dirname, '../../src/features/auth/messages.ts'), 'utf8');
    expect(source).not.toMatch(/from\s+['"][^'"]*login-flow['"]/);
    expect(source).toMatch(
      /export type LoginFailureReason\s*=\s*\|?\s*'invalid_credentials'\s*\|\s*'invalid_email'\s*\|\s*'rate_limited'\s*\|\s*'unavailable'\s*\|\s*'network'\s*\|\s*'trainer'\s*\|\s*'generic'/,
    );
  });
});

describe('password reset texts (PWRESET-02, 05, 06, 07, 08)', () => {
  it('are exactly the spec texts', () => {
    expect(resetMessages.title).toBe('Esqueceu a senha?');
    expect(resetMessages.intro).toBe('Informe o e-mail da sua conta. Vamos enviar um link para criar uma nova senha.');
    expect(resetMessages.send).toBe('Enviar link');
    expect(resetMessages.needsInternet).toBe('Precisa de internet.');
    expect(resetMessages.failed).toBe('Não foi possível enviar o link. Tente novamente.');
    expect(resetMessages.sentTitle).toBe('Verifique seu e-mail');
    expect(resetMessages.sent).toBe(
      'Se houver uma conta com este e-mail, enviamos um link para criar uma nova senha. O link vale por 1 hora.',
    );
    expect(resetMessages.steps).toEqual(['Abra o e-mail e toque no link.', 'Crie a nova senha no site.', 'Volte ao app e entre.']);
    expect(resetMessages.backToLogin).toBe('Voltar para o login');
    expect(resetMessages.resend).toBe('Reenviar link');
  });

  it('the sent text does not say whether the account exists', () => {
    expect(resetMessages.sent).toMatch(/^Se houver uma conta/);
    expect(resetMessages.sent).not.toMatch(/não existe|não encontramos|enviamos para sua conta/i);
  });

  it.each([
    [60, 'Reenviar em 1:00'],
    [52, 'Reenviar em 0:52'],
    [5, 'Reenviar em 0:05'],
    [0, 'Reenviar em 0:00'],
  ])('%i seconds reads "%s"', (seconds, text) => {
    expect(formatResendWait(seconds)).toBe(text);
  });
});
