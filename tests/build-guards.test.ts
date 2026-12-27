import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

const { checkApiUrl } = require('../config/check-api-url');
const appConfig = require('../app.config');

const root = path.join(__dirname, '..');
const build = (url?: string, profile = 'preview') => () =>
  checkApiUrl({ EAS_BUILD: 'true', EAS_BUILD_PROFILE: profile, EXPO_PUBLIC_API_URL: url });

const sources = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const file = path.join(dir, name);
    return statSync(file).isDirectory() ? sources(file) : /\.tsx?$/.test(name) ? [file] : [];
  });
const code = sources(path.join(root, 'src')).map((file) => ({ file: path.relative(root, file), text: readFileSync(file, 'utf8') }));
const matches = (pattern: RegExp) =>
  code.flatMap(({ file, text }) => text.split('\n').filter((line) => pattern.test(line)).map((line) => `${file}: ${line.trim()}`));

describe('HARD-02: the installable build', () => {
  it.each(['preview', 'production'])('%s stops without the variable, naming it', (profile) => {
    expect(build(undefined, profile)).toThrow('EXPO_PUBLIC_API_URL');
  });

  it.each(['http://example.com/api', 'ftp://example.com', 'https://', 'example.com/api'])('stops with %s', (url) => {
    expect(build(url)).toThrow('https://');
  });

  it('accepts https, and leaves development and local runs alone', () => {
    expect(build('https://example.com/api')).not.toThrow();
    expect(build('http://192.168.0.1:8000/api', 'development')).not.toThrow();
    expect(() => checkApiUrl({ EXPO_PUBLIC_API_URL: 'http://192.168.0.1:8000/api' })).not.toThrow();
  });

  it('keeps the settings of app.json', () => {
    expect(appConfig({ config: { name: 'EvoFit' } })).toEqual({ name: 'EvoFit' });
  });
});

describe('HARD-03: nothing secret in the package or the repository', () => {
  it('reads only the public API address from the environment', () => {
    const read = new Set(code.flatMap(({ text }) => text.match(/process\.env\.[A-Z0-9_]+/g) ?? []));
    expect([...read].filter((name) => name !== 'process.env.EXPO_PUBLIC_')).toEqual(['process.env.EXPO_PUBLIC_API_URL']);
  });

  it('writes no server address in the code', () => {
    // omronhealthcare and who are the published references of the body composition ranges (BFIG-07), and the two
    // store pages are where the student updates the app (UPD-03). None is a server of the app.
    const allowed = /https?:\/\/(localhost|flow\.polar\.com|(www\.)?youtube(-nocookie)?\.com|youtu\.be|omronhealthcare\.com\/|www\.who\.int\/|apps\.apple\.com\/br\/app\/id6844738273['"`]|play\.google\.com\/store\/apps\/details\?id=com\.eltonsarmanho\.evofit['"`])/;
    const addresses = matches(/['"`]https?:\/\/[a-z0-9]/i).filter((line) => !allowed.test(line));
    expect(addresses).toEqual([]);
  });
});

describe('HARD-05: no log outside development', () => {
  it('guards every console call with __DEV__', () => {
    expect(matches(/\bconsole\.\w+\(/).filter((line) => !line.includes('if (__DEV__) console.'))).toEqual([]);
  });
});

describe('HARD-13: the end to end flow', () => {
  const flow = readFileSync(path.join(root, '.maestro', 'main-flow.yaml'), 'utf8');

  it('takes the account from the command line, never from the file', () => {
    expect(flow.match(/inputText: .*/g)).toEqual(['inputText: ${EMAIL}', 'inputText: ${PASSWORD}', 'inputText: "42"']);
  });

  it('goes through the five steps in order', () => {
    const at = ['"Entrar"', '"Diário.*"', '"Concluir exercício"', '"Evolução.*"', '"Sair da conta'].map((step) => flow.indexOf(step));
    expect(at).not.toContain(-1);
    expect(at).toEqual([...at].sort((a, b) => a - b));
    expect(flow).toContain('visible: ".*42 ?kg.*"');
  });
});

describe('HARD-02: the build runs the check', () => {
  const before = { ...process.env };
  afterEach(() => {
    process.env = { ...before };
  });

  it('loading the configuration of an installable build with a http address fails', () => {
    Object.assign(process.env, { EAS_BUILD: 'true', EAS_BUILD_PROFILE: 'preview', EXPO_PUBLIC_API_URL: 'http://example.com/api' });

    expect(() => appConfig({ config: {} })).toThrow('https://');
  });
});
