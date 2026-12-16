/** Every user-facing text of the login flow, fixed and in Brazilian Portuguese (AUTH-12). */
export const messages = {
  invalidCredentials: 'E-mail ou senha incorretos.',
  invalidEmail: 'Informe um e-mail válido.',
  passwordRequired: 'Informe a senha.',
  unavailable: 'Login indisponível no momento. Tente novamente mais tarde.',
  network: 'Sem conexão com o servidor. Verifique sua internet e tente novamente.',
  generic: 'Não foi possível entrar. Tente novamente.',
  trainer: 'Esta conta é de treinador. Use a versão web do EvoFit.',
  sessionExpired: 'Sua sessão expirou. Entre novamente.',
  forgotPassword: 'Esqueceu a senha? Crie uma nova no site do EvoFit, em "Esqueceu a senha?".',
  forgotLink: 'Esqueci minha senha',
} as const;

/** The texts of the password reset request (PWRESET-02, 05, 07, 08). */
export const resetMessages = {
  title: 'Esqueceu a senha?',
  intro: 'Informe o e-mail da sua conta. Vamos enviar um link para criar uma nova senha.',
  send: 'Enviar link',
  needsInternet: 'Precisa de internet.',
  failed: 'Não foi possível enviar o link. Tente novamente.',
  sentTitle: 'Verifique seu e-mail',
  sent: 'Se houver uma conta com este e-mail, enviamos um link para criar uma nova senha. O link vale por 1 hora.',
  steps: ['Abra o e-mail e toque no link.', 'Crie a nova senha no site.', 'Volte ao app e entre.'],
  backToLogin: 'Voltar para o login',
  otherEmail: 'Usar outro e-mail',
  resend: 'Reenviar link',
} as const;

/** "Reenviar em m:ss" while the wait runs (PWRESET-06). */
export function formatResendWait(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  return `Reenviar em ${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

export type LoginFailureReason =
  | 'invalid_credentials'
  | 'invalid_email'
  | 'rate_limited'
  | 'unavailable'
  | 'network'
  | 'trainer'
  | 'generic';

const DEFAULT_RETRY_AFTER_SECONDS = 60;

/** "Muitas tentativas. Tente novamente em m:ss." (AUTH-08). */
export function formatRateLimit(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(total / 60);
  const rest = String(total % 60).padStart(2, '0');
  return `Muitas tentativas. Tente novamente em ${minutes}:${rest}.`;
}

/** Text for a failed login. Takes only codes, never a server detail or an exception message. */
export function messageForOutcome({ reason, retryAfter }: { reason: LoginFailureReason; retryAfter?: number }): string {
  switch (reason) {
    case 'invalid_credentials':
      return messages.invalidCredentials;
    case 'invalid_email':
      return messages.invalidEmail;
    case 'rate_limited':
      return formatRateLimit(retryAfter ?? DEFAULT_RETRY_AFTER_SECONDS);
    case 'unavailable':
      return messages.unavailable;
    case 'network':
      return messages.network;
    case 'trainer':
      return messages.trainer;
    case 'generic':
      return messages.generic;
  }
}
