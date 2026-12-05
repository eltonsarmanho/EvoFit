import { classifyVideoUrl, isAllowedEmbedNavigation } from '@/features/training/domain/video';

const ID = 'dQw4w9WgXcQ';
const EMBED = `https://www.youtube-nocookie.com/embed/${ID}`;
const youtube = { kind: 'youtube', id: ID, embedUrl: EMBED };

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
  ])('recognizes %j with the canonical embed address', (url) => {
    expect(classifyVideoUrl(url)).toEqual(youtube);
  });

  it('accepts ids made of letters, digits, "_" and "-"', () => {
    expect(classifyVideoUrl('https://youtu.be/a_B-c1D2e3F')).toEqual({
      kind: 'youtube',
      id: 'a_B-c1D2e3F',
      embedUrl: 'https://www.youtube-nocookie.com/embed/a_B-c1D2e3F',
    });
  });

  it('builds the embed address from the id only (nothing else of the input survives)', () => {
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

  it('the embed address of every youtube result is exactly the canonical one', () => {
    for (const url of [`https://youtu.be/${ID}`, `https://m.youtube.com/watch?v=${ID}&x=1`, `https://youtube-nocookie.com/embed/${ID}?rel=0`]) {
      const result = classifyVideoUrl(url);
      expect(result).toMatchObject({ kind: 'youtube' });
      if (result?.kind === 'youtube') expect(result.embedUrl).toBe(`https://www.youtube-nocookie.com/embed/${result.id}`);
    }
  });
});

describe('VID-10: isAllowedEmbedNavigation', () => {
  it('accepts the embed of that id and about:blank', () => {
    expect(isAllowedEmbedNavigation(EMBED, ID)).toBe(true);
    expect(isAllowedEmbedNavigation('about:blank', ID)).toBe(true);
  });

  it('accepts the same embed with player query parameters', () => {
    expect(isAllowedEmbedNavigation(`${EMBED}?rel=0&playsinline=1`, ID)).toBe(true);
  });

  it.each([
    ['another video id', 'https://www.youtube-nocookie.com/embed/AAAAAAAAAAA'],
    ['another host', `https://www.youtube.com/embed/${ID}`],
    ['the host without www', `https://youtube-nocookie.com/embed/${ID}`],
    ['the watch page', `https://www.youtube.com/watch?v=${ID}`],
    ['http', `http://www.youtube-nocookie.com/embed/${ID}`],
    ['javascript:', 'javascript:alert(1)'],
    ['data:', 'data:text/html,hi'],
    ['file:', 'file:///etc/passwd'],
    ['intent:', `intent://youtu.be/${ID}#Intent;end`],
    ['youtube app scheme', `vnd.youtube://${ID}`],
    ['lookalike host', `https://www.youtube-nocookie.com.evil.com/embed/${ID}`],
    ['userinfo naming the real host', `https://www.youtube-nocookie.com@evil.com/embed/${ID}`],
    ['userinfo on the real host', `https://u:p@www.youtube-nocookie.com/embed/${ID}`],
    ['another port', `https://www.youtube-nocookie.com:8443/embed/${ID}`],
    ['a path under the embed', `${EMBED}/x`],
    ['a path traversal to another id', `https://www.youtube-nocookie.com/embed/${ID}/../AAAAAAAAAAA`],
    ['an encoded slash', `https://www.youtube-nocookie.com/embed/${ID}%2F..`],
    ['the embed root', 'https://www.youtube-nocookie.com/embed/'],
    ['about:blank with a payload', 'about:blank#x'],
    ['about:srcdoc', 'about:srcdoc'],
    ['an empty string', ''],
    ['whitespace', '   '],
    ['a protocol-relative form', `//www.youtube-nocookie.com/embed/${ID}`],
    ['garbage', 'not a url'],
  ])('refuses %s', (_name, url) => {
    expect(isAllowedEmbedNavigation(url, ID)).toBe(false);
  });

  it.each(['', 'short', '../x', 'abcdefghijkl', 'a/b', '?'])('refuses everything for the invalid id %j', (id) => {
    expect(isAllowedEmbedNavigation(`https://www.youtube-nocookie.com/embed/${id}`, id)).toBe(false);
  });

  it('does not throw on non-string input or very long input', () => {
    expect(isAllowedEmbedNavigation(undefined as unknown as string, ID)).toBe(false);
    expect(isAllowedEmbedNavigation('a'.repeat(200_000), ID)).toBe(false);
  });
});
