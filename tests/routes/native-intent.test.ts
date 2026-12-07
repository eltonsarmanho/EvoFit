import { redirectSystemPath } from '@/app/+native-intent';

it.each(['evofit://polar?state=s&code=c', 'evofit://polar', 'exp://192.168.0.10:8081/--/polar?state=s&code=c', 'exps://x.example/--/polar?code=c'])(
  'the router ignores the Polar answer %s, which the authentication window reads (POL-08)',
  (path) => {
    expect(redirectSystemPath({ path, initial: false })).toBeNull();
    expect(redirectSystemPath({ path, initial: true })).toBe('/perfil');
  },
);

it.each(['evofit://training/2026-12-07', 'exp://192.168.0.10:8081/--/diario', 'evofit://polarize', '/perfil'])(
  'leaves %s alone',
  (path) => {
    expect(redirectSystemPath({ path, initial: false })).toBe(path);
  },
);
