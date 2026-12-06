import {
  classifyVideoUrl,
  failureLog,
  failureMessage,
  httpFailure,
  isAllowedPlayerRequest,
  PLAYER_BASE_URL,
  playerErrorFailure,
  PLAYER_TIMEOUT_FAILURE,
  WEBVIEW_FAILURE,
} from '@/features/training/domain/video';

const ID = 'dQw4w9WgXcQ';
const EMBED = `https://www.youtube.com/embed/${ID}`;
const youtube = { kind: 'youtube', id: ID };

describe('VID-01: YouTube forms become a player source', () => {
  it.each([
    `https://youtu.be/${ID}`,
    `https://youtu.be/${ID}?t=10`,
    `https://youtu.be/${ID}/`,
    `https://youtube.com/watch?v=${ID}`,
    `https://www.youtube.com/watch?v=${ID}`,
    `https://m.youtube.com/watch?v=${ID}`,
    `https://www.youtube.com/watch?feature=share&v=${ID}&t=5s`,
    `https://www.youtube.com/shorts/${ID}`,
    `https://www.youtube.com/embed/${ID}`,
    `https://www.youtube.com/live/${ID}`,
    `https://www.youtube.com/v/${ID}`,
    `https://youtube-nocookie.com/embed/${ID}`,
    `https://www.youtube-nocookie.com/embed/${ID}`,
    `HTTPS://WWW.YOUTUBE.COM/watch?v=${ID}`,
    `  https://youtu.be/${ID}  `,
    `https://youtube.com:443/watch?v=${ID}`,
  ])('recognizes %j keeping only the id', (url) => {
    expect(classifyVideoUrl(url)).toEqual(youtube);
  });

  it('accepts ids made of letters, digits, "_" and "-"', () => {
    expect(classifyVideoUrl('https://youtu.be/a_B-c1D2e3F')).toEqual({ kind: 'youtube', id: 'a_B-c1D2e3F' });
  });

  it('keeps the id only (nothing else of the input survives)', () => {
    const result = classifyVideoUrl(`https://www.youtube.com/watch?v=${ID}&autoplay=1&list=x#frag`);

    expect(result).toEqual(youtube);
  });
});

describe('VID-08: other https addresses are external', () => {
  it.each([
    'https://example.com/a',
    'https://example.com',
    'HTTPS://example.com/a',
    'https://vimeo.com/123456',
    'https://youtube.com/@channel',
    'https://www.youtube.com/playlist?list=PL123',
    `https://youtu.be/${ID}/extra`,
    `https://www.youtube.com/watch`,
    `https://www.youtube.com/watch?x=${ID}`,
  ])('classifies %j as external', (url) => {
    expect(classifyVideoUrl(url)).toMatchObject({ kind: 'external' });
  });

  it('keeps the address for the system browser', () => {
    expect(classifyVideoUrl('https://example.com/a')).toEqual({ kind: 'external', url: 'https://example.com/a' });
  });

  it.each(['short', 'abcdefghijkl', 'abcdefghij', 'abcdefghi!k', 'abcdefghi k', ''])(
    'a YouTube address with the invalid id %j is external (spec edge case)',
    (id) => {
      expect(classifyVideoUrl(`https://www.youtube.com/watch?v=${id}`)).toMatchObject({ kind: 'external' });
      expect(classifyVideoUrl(`https://youtu.be/${id}`)).toMatchObject({ kind: 'external' });
      expect(classifyVideoUrl(`https://www.youtube.com/shorts/${id}`)).toMatchObject({ kind: 'external' });
    },
  );
});

describe('VID-09: addresses that are not https', () => {
  it.each([
    'http://example.com/a',
    `http://youtu.be/${ID}`,
    `http://www.youtube.com/watch?v=${ID}`,
    'javascript:alert(1)',
    'JaVaScRiPt:alert(1)',
    'data:text/html,hi',
    'ftp://example.com/a',
    'file:///etc/passwd',
    `intent://youtu.be/${ID}#Intent;scheme=https;end`,
    'example.com/a',
    `//www.youtube.com/watch?v=${ID}`,
    `www.youtube.com/watch?v=${ID}`,
    'https://',
    'https:',
    '',
    '   ',
    '\n\t',
  ])('returns null for %j', (url) => {
    expect(classifyVideoUrl(url)).toBeNull();
  });

  it.each([undefined, null, 42, {}, []])('returns null (no throw) for the non-string %p', (value) => {
    expect(classifyVideoUrl(value as unknown as string)).toBeNull();
  });
});

describe('VID-10: adversarial addresses never become a player source', () => {
  it.each([
    ['lookalike suffix', `https://youtube.com.evil.com/watch?v=${ID}`],
    ['lookalike prefix', `https://evilyoutube.com/watch?v=${ID}`],
    ['lookalike short host', `https://evilyoutu.be/${ID}`],
    ['lookalike nocookie', `https://youtube-nocookie.com.evil.com/embed/${ID}`],
    ['unknown subdomain', `https://evil.youtube.com/watch?v=${ID}`],
    ['host as a path segment', `https://evil.com/youtube.com/watch?v=${ID}`],
    ['host in the query', `https://evil.com/?u=https://youtube.com/watch?v=${ID}`],
    ['userinfo naming the real host', `https://youtube.com@evil.com/watch?v=${ID}`],
    ['userinfo on the real host', `https://user@www.youtube.com/watch?v=${ID}`],
    ['userinfo with password on the real host', `https://user:pw@youtu.be/${ID}`],
    ['non-default port', `https://www.youtube.com:8443/watch?v=${ID}`],
    ['port that hides the host', `https://youtube.com:evil.com/watch?v=${ID}`],
    ['trailing dot host', `https://youtube.com./watch?v=${ID}`],
    ['punycode lookalike', `https://xn--youtub-8qa.com/watch?v=${ID}`],
    ['underscore host', `https://youtube_com.evil.com/watch?v=${ID}`],
  ])('%s: not a youtube source', (_name, url) => {
    const result = classifyVideoUrl(url);

    expect(result === null || result.kind === 'external').toBe(true);
  });

  it.each([
    `https://youtu.be/%64Qw4w9WgXcQ`,
    `https://www.youtube.com/watch?v=${ID}%0a`,
    `https://www.youtube.com/watch?v=${ID}%00`,
    `https://youtu.be/${ID}%2F..`,
    `https://www.youtube.com/watch?v=${ID}"><script>`,
    `https://www.youtube.com/watch?v=../../x`,
  ])('an id with encoded or extra characters is external: %j', (url) => {
    expect(classifyVideoUrl(url)).toMatchObject({ kind: 'external' });
  });

  it('a percent-encoded query value is decoded once and the embed is still built from the valid id', () => {
    expect(classifyVideoUrl('https://www.youtube.com/watch?v=%64Qw4w9WgXcQ')).toEqual(youtube);
    expect(classifyVideoUrl(`https://@youtu.be/${ID}`)).toEqual(youtube);
    // the URL parser strips surrounding control characters; the embed is still built from the id
    expect(classifyVideoUrl(`https://youtu.be/${ID}\u0000`)).toEqual(youtube);
  });

  it('a duplicated v parameter uses the first value and still yields a canonical embed', () => {
    const result = classifyVideoUrl(`https://www.youtube.com/watch?v=${ID}&v=evil/../x`);

    expect(result).toEqual(youtube);
  });

  it('internal whitespace never reaches a player source', () => {
    for (const url of [`https://www.youtube.com/watch?v=${ID} x`, `https://www.you tube.com/watch?v=${ID}`, `https://youtu.be/ ${ID}`]) {
      const result = classifyVideoUrl(url);
      expect(result === null || result.kind === 'external').toBe(true);
    }
  });

  it('a very long address does not throw and is not a player source', () => {
    const long = 'a'.repeat(200_000);
    for (const url of [`https://www.youtube.com/watch?v=${long}`, `https://youtu.be/${long}`, `https://${long}.com/x`, `https://example.com/${long}`]) {
      const result = classifyVideoUrl(url);
      expect(result === null || result.kind === 'external').toBe(true);
    }
  });
});

describe('VID-10: isAllowedPlayerRequest', () => {
  const frame = (url: string, id = ID) => isAllowedPlayerRequest({ url, isTopFrame: false }, id);
  const top = (url: string, id = ID) => isAllowedPlayerRequest({ url, isTopFrame: true }, id);
  const anywhere = (url: string, id = ID) => frame(url, id) || top(url, id);

  it('exposes the app origin (not a YouTube address) as the player page address', () => {
    expect(PLAYER_BASE_URL).toBe('https://com.evofit.app');
  });

  it('accepts about:blank, about:srcdoc, the own page and the own embed', () => {
    for (const url of ['about:blank', 'about:srcdoc', `${PLAYER_BASE_URL}/`, EMBED, `${EMBED}?enablejsapi=1&origin=https%3A%2F%2Fcom.evofit.app`]) {
      expect(frame(url)).toBe(true);
      expect(top(url)).toBe(true);
    }
  });

  // Android always reports isTopFrame = true (react-native-webview TopShouldStartLoadWithRequestEvent.kt) and
  // iOS compares the URL with the main document, so the player's own iframe can arrive as the top frame.
  it('accepts the own embed even when the WebView reports it as the top frame', () => {
    expect(top(EMBED)).toBe(true);
    expect(top(`${EMBED}?enablejsapi=1`)).toBe(true);
    expect(isAllowedPlayerRequest({ url: EMBED }, ID)).toBe(true);
  });

  describe('S2: the page is exactly the app origin', () => {
    it.each([
      ['the page', 'https://com.evofit.app/'],
      ['the page without the slash', 'https://com.evofit.app'],
      ['the page in upper case', 'HTTPS://COM.EVOFIT.APP/'],
    ])('accepts %s', (_name, url) => {
      expect(anywhere(url)).toBe(true);
    });

    it.each([
      ['a query', 'https://com.evofit.app/?x'],
      ['an empty query', 'https://com.evofit.app/?'],
      ['a fragment', 'https://com.evofit.app/#f'],
      ['an empty fragment', 'https://com.evofit.app/#'],
      ['another path', 'https://com.evofit.app/watch'],
      ['http', 'http://com.evofit.app/'],
      ['another port', 'https://com.evofit.app:8443/'],
      ['userinfo', 'https://u:p@com.evofit.app/'],
      ['a parent domain', 'https://evofit.app/'],
      ['a lookalike suffix', 'https://com.evofit.app.evil.com/'],
      ['intent:', 'intent://com.evofit.app/#Intent;scheme=https;end'],
      ['the old YouTube page', 'https://www.youtube.com/'],
    ])('rejects %s', (_name, url) => {
      expect(anywhere(url)).toBe(false);
    });
  });

  it('refuses YouTube pages other than the own embed, in any frame', () => {
    for (const url of ['https://www.youtube.com/feed/subscriptions', `https://www.youtube.com/watch?v=${ID}`, 'https://www.youtube.com/embed/AAAAAAAAAAA']) {
      expect(anywhere(url)).toBe(false);
    }
  });

  it.each([
    ['another video id', 'https://www.youtube.com/embed/AAAAAAAAAAA'],
    ['the no-cookie host', `https://www.youtube-nocookie.com/embed/${ID}`],
    ['the host without www', `https://youtube.com/embed/${ID}`],
    ['the watch page', `https://www.youtube.com/watch?v=${ID}`],
    ['http', `http://www.youtube.com/embed/${ID}`],
    ['javascript:', 'javascript:alert(1)'],
    ['data:', 'data:text/html,hi'],
    ['blob:', 'blob:https://www.youtube.com/0b2f4c1e-0000-4000-8000-000000000000'],
    ['file:', 'file:///etc/passwd'],
    ['intent:', `intent://youtu.be/${ID}#Intent;end`],
    ['intent: shaped like the embed', `intent://www.youtube.com/embed/${ID}#Intent;scheme=https;end`],
    ['youtube app scheme', `vnd.youtube://${ID}`],
    ['lookalike host', `https://www.youtube.com.evil.com/embed/${ID}`],
    ['a third-party host', 'https://lonelycpp.github.io/react-native-youtube-iframe/iframe_v2.html'],
    ['userinfo naming the real host', `https://www.youtube.com@evil.com/embed/${ID}`],
    ['userinfo on the real host', `https://u:p@www.youtube.com/embed/${ID}`],
    ['another port', `https://www.youtube.com:8443/embed/${ID}`],
    ['a path under the embed', `${EMBED}/x`],
    ['a path traversal to another id', `${EMBED}/../AAAAAAAAAAA`],
    ['an encoded slash', `${EMBED}%2F..`],
    ['the embed root', 'https://www.youtube.com/embed/'],
    ['about:blank with a payload', 'about:blank#x'],
    ['about:srcdoc with a payload', 'about:srcdoc#x'],
    ['an empty string', ''],
    ['whitespace', '   '],
    ['a protocol-relative form', `//www.youtube.com/embed/${ID}`],
    ['garbage', 'not a url'],
  ])('refuses %s', (_name, url) => {
    expect(frame(url)).toBe(false);
    expect(top(url)).toBe(false);
  });

  it.each(['', 'short', '../x', 'abcdefghijkl', 'a/b', '?'])('refuses everything for the invalid id %j', (id) => {
    expect(frame(`https://www.youtube.com/embed/${id}`, id)).toBe(false);
    expect(top(`${PLAYER_BASE_URL}/`, id)).toBe(false);
    expect(top('about:blank', id)).toBe(false);
  });

  it('does not throw on non-string input or very long input', () => {
    expect(isAllowedPlayerRequest({ url: undefined }, ID)).toBe(false);
    expect(frame('a'.repeat(200_000))).toBe(false);
  });
});

describe('VID-07: why the player failed', () => {
  it.each([
    ['invalid_parameter', '2', 'player'],
    ['HTML5_error', '5', 'player'],
    ['video_not_found', '100', 'player'],
    ['embed_not_allowed', '101/150', 'embed'],
  ])('the package error %s is code %s', (name, code, reason) => {
    expect(playerErrorFailure(name)).toEqual({ reason, code, log: code });
  });

  it.each([[undefined], [null], ['unknown'], [{ nativeEvent: {} }], [153]])(
    'a nameless package error (%p) is 152/153 probable: reason identification, no code',
    (name) => {
      expect(playerErrorFailure(name)).toEqual({ reason: 'identification', code: null, log: 'undefined' });
    },
  );

  it('describes the timeout, the WebView error and the HTTP error', () => {
    expect(PLAYER_TIMEOUT_FAILURE).toEqual({ reason: 'timeout', code: null, log: 'timeout' });
    expect(WEBVIEW_FAILURE).toEqual({ reason: 'webview', code: null, log: 'webview' });
    expect(httpFailure(403)).toEqual({ reason: 'http', code: null, log: 'http 403' });
    for (const status of [undefined, 'x', 1.5, NaN, '403 https://evil.example']) {
      expect(httpFailure(status)).toEqual({ reason: 'http', code: null, log: 'http' });
    }
  });

  it('the student sees the YouTube code or "sem código"', () => {
    expect(failureMessage(playerErrorFailure('embed_not_allowed'))).toBe('Não foi possível carregar o vídeo (código 101/150).');
    expect(failureMessage(playerErrorFailure('video_not_found'))).toBe('Não foi possível carregar o vídeo (código 100).');
    expect(failureMessage(playerErrorFailure(undefined))).toBe('Não foi possível carregar o vídeo (sem código).');
    expect(failureMessage(PLAYER_TIMEOUT_FAILURE)).toBe('Não foi possível carregar o vídeo (sem código).');
  });

  it('the log line has the agreed format and nothing else', () => {
    expect(failureLog(playerErrorFailure('video_not_found'))).toBe('[video] erro 100');
    expect(failureLog(playerErrorFailure(undefined))).toBe('[video] erro undefined');
    expect(failureLog(PLAYER_TIMEOUT_FAILURE)).toBe('[video] erro timeout');
    expect(failureLog(httpFailure(500))).toBe('[video] erro http 500');
    expect(failureLog(WEBVIEW_FAILURE)).toBe('[video] erro webview');
  });
});
