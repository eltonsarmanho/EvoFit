import { greeting } from '@/features/auth/greeting';

describe('home greeting (AUTH-39)', () => {
  it.each([
    ['Maria da Silva', 'Olá, Maria!'],
    ['  João  Pedro ', 'Olá, João!'],
    ['Ana', 'Olá, Ana!'],
  ])('%j becomes %j', (name, expected) => {
    expect(greeting(name)).toBe(expected);
  });

  it.each([
    ['null', null],
    ['an empty name', ''],
    ['a name with only spaces', '   '],
  ])('%s gives the plain greeting', (_label, name) => {
    expect(greeting(name)).toBe('Olá!');
  });

  it.each([
    ['a tab', 'Maria\tda Silva'],
    ['a line break', 'Maria\nda Silva'],
    ['a leading tab and a CRLF', '\tMaria\r\nda Silva'],
  ])('uses the first chunk when %s separates the names', (_label, name) => {
    expect(greeting(name)).toBe('Olá, Maria!');
  });
});
