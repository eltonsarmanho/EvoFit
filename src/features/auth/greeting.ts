/** "Olá, <first name>!" from the account name; "Olá!" when there is no usable name (AUTH-39). */
export function greeting(name: string | null): string {
  const first = name?.trim().split(/\s+/)[0];
  return first ? `Olá, ${first}!` : 'Olá!';
}
